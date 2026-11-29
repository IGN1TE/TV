#!/usr/bin/env python3
"""HallowOS local webOS package bridge with user-managed HTTPS repositories."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, urljoin
from urllib.request import Request, urlopen
import secrets, subprocess, urllib.parse, json, re, hashlib, os, ipaddress

HOST = "0.0.0.0"
PORT = 8765
DEVICE = "lg-tv"
TOKEN = secrets.token_urlsafe(24)
MAX_BYTES = 200 * 1024 * 1024
MAX_MANIFEST = 2 * 1024 * 1024
HALLOWOS_APP_ID = "com.ign1te.hallowos"
UPLOAD_DIR = Path.home() / "HallowOS-Install-Queue"
CONFIG = Path.home() / ".hallowos-repositories.json"
ROLLBACK_PACKAGE = UPLOAD_DIR / "hallowos-last-known-good.ipk"
ROLLBACK_META = UPLOAD_DIR / "hallowos-last-known-good.json"
UPLOAD_DIR.mkdir(exist_ok=True)

def read_repos():
    try:
        data=json.loads(CONFIG.read_text())
        return data if isinstance(data,list) else []
    except Exception:
        return []

def write_repos(items):
    CONFIG.write_text(json.dumps(items,indent=2))
    try: CONFIG.chmod(0o600)
    except OSError: pass

def safe_https(url):
    p=urlparse(url)
    if p.scheme!="https" or not p.hostname or p.username or p.password:
        raise ValueError("Repository and package URLs must use HTTPS and cannot contain credentials.")
    if p.port not in (None,443):
        raise ValueError("Only standard HTTPS port 443 is allowed.")
    return p

def fetch_bytes(url,limit):
    p=safe_https(url)
    req=Request(url,headers={"User-Agent":"HallowOS-Store/0.8"})
    with urlopen(req,timeout=20) as r:
        final=urlparse(r.geturl())
        if final.scheme!="https" or final.hostname!=p.hostname:
            raise ValueError("Redirect to a different host was blocked.")
        data=r.read(limit+1)
    if len(data)>limit: raise ValueError("Remote resource exceeds size limit.")
    return data

def github_latest_hallowos_release():
    api_url="https://api.github.com/repos/IGN1TE/TV/releases/latest"
    req=Request(api_url,headers={"User-Agent":"HallowOS-Updater/1.0","Accept":"application/vnd.github+json"})
    with urlopen(req,timeout=20) as r:
        if urlparse(r.geturl()).hostname!="api.github.com": raise ValueError("Unexpected GitHub API redirect.")
        release=json.loads(r.read(2*1024*1024).decode("utf-8"))
    if not isinstance(release,dict) or release.get("draft") or release.get("prerelease"):
        raise ValueError("No stable published HallowOS release was found.")
    tag=str(release.get("tag_name",""))
    version=tag[1:] if tag.startswith("v") else tag
    if not re.fullmatch(r"\d+\.\d+\.\d+",version): raise ValueError("GitHub release tag must be vMAJOR.MINOR.PATCH.")
    assets=release.get("assets",[])
    by_name={str(a.get("name")):a for a in assets if isinstance(a,dict)}
    package_name="HallowOS-"+version+".ipk"
    checksum_name=package_name+".sha256"
    package=by_name.get(package_name); checksum=by_name.get(checksum_name)
    if not package or not checksum: raise ValueError("Release is missing the expected IPK package or SHA-256 sidecar: "+package_name)
    for asset in (package,checksum):
        u=urlparse(str(asset.get("browser_download_url","")))
        if u.scheme!="https" or u.hostname!="github.com" or not u.path.startswith("/IGN1TE/TV/releases/download/"):
            raise ValueError("Release asset URL is not from the approved IGN1TE/TV repository.")
    return {"id":HALLOWOS_APP_ID,"version":version,"tag_name":tag,
            "package_url":package["browser_download_url"],"checksum_url":checksum["browser_download_url"],
            "sha256":str(release.get("body", ""))[:3000],
            "release_notes":str(release.get("body", ""))[:3000]}

def fetch_github_release_asset(url,limit):
    p=urlparse(url)
    if p.scheme!="https" or p.hostname!="github.com" or not p.path.startswith("/IGN1TE/TV/releases/download/"):
        raise ValueError("Only release assets from IGN1TE/TV are allowed.")
    req=Request(url,headers={"User-Agent":"HallowOS-Updater/1.0","Accept":"application/octet-stream"})
    with urlopen(req,timeout=90) as r:
        final=urlparse(r.geturl())
        if final.scheme!="https" or final.hostname not in ("release-assets.githubusercontent.com","objects.githubusercontent.com"):
            raise ValueError("GitHub release asset redirected to an unapproved host.")
        data=r.read(limit+1)
    if len(data)>limit: raise ValueError("GitHub release asset exceeds the allowed size.")
    return data

def cache_previous_release(version):
    """Cache a signed-by-release-checksum prior IPK when that exact release exists."""
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        return {"available": False, "message": "Installed version is not a stable semantic version; no rollback package cached."}
    tag="v"+version
    api_url="https://api.github.com/repos/IGN1TE/TV/releases/tags/"+tag
    req=Request(api_url,headers={"User-Agent":"HallowOS-Rollback/1.0","Accept":"application/vnd.github+json"})
    try:
        with urlopen(req,timeout=20) as r: release=json.loads(r.read(2*1024*1024).decode("utf-8"))
        assets={str(a.get("name")):a for a in release.get("assets",[]) if isinstance(a,dict)}
        package_name="HallowOS-"+version+".ipk"
        package=assets.get(package_name); checksum=assets.get(package_name+".sha256")
        if not package or not checksum: return {"available":False,"message":"No published IPK/checksum exists for currently installed version "+version+". Settings backup will still be kept."}
        package_url=str(package.get("browser_download_url","")); checksum_url=str(checksum.get("browser_download_url",""))
        package_bytes=fetch_github_release_asset(package_url,MAX_BYTES)
        checksum_text=fetch_github_release_asset(checksum_url,4096).decode("utf-8",errors="replace")
        match=re.search(r"(?i)\b([a-f0-9]{64})\b",checksum_text)
        if not match: raise ValueError("Previous release checksum sidecar is invalid.")
        digest=match.group(1).lower()
        if not secrets.compare_digest(hashlib.sha256(package_bytes).hexdigest(),digest): raise ValueError("Previous release package checksum mismatch.")
        ROLLBACK_PACKAGE.write_bytes(package_bytes)
        ROLLBACK_META.write_text(json.dumps({"version":version,"sha256":digest,"cached_at":__import__('datetime').datetime.now().isoformat()},indent=2))
        try: ROLLBACK_PACKAGE.chmod(0o600); ROLLBACK_META.chmod(0o600)
        except OSError: pass
        return {"available":True,"version":version,"message":"Verified previous release cached for rollback."}
    except Exception as e:
        return {"available":False,"message":"Could not cache previous release: "+str(e)+". Settings backup will still be kept."}

def load_manifest(repo):
    raw=fetch_bytes(repo["url"],MAX_MANIFEST)
    data=json.loads(raw.decode("utf-8"))
    if not isinstance(data,dict) or not isinstance(data.get("apps"),list):
        raise ValueError("Manifest must be JSON with an apps array.")
    base=safe_https(repo["url"])
    cleaned=[]
    for app in data["apps"]:
        if not isinstance(app,dict): continue
        app_id=str(app.get("id",""))
        name=str(app.get("name",""))
        version=str(app.get("version",""))
        package=str(app.get("package_url",""))
        digest=str(app.get("sha256","")).lower()
        if not re.fullmatch(r"[A-Za-z0-9._-]{1,160}",app_id): continue
        if not name or len(name)>100 or not version or len(version)>40: continue
        try: target=safe_https(urljoin(repo["url"],package))
        except Exception: continue
        if target.hostname!=base.hostname: continue
        if not re.fullmatch(r"[a-f0-9]{64}",digest): continue
        cleaned.append({
            "id":app_id,"name":name,"version":version,
            "description":str(app.get("description",""))[:500],
            "category":str(app.get("category","Other"))[:40],
            "package_url":target.geturl(),"sha256":digest,
            "repo_name":repo.get("name","Repository"),"repo_url":repo["url"]
        })
    return cleaned


def load_hallowos_update(manifest_url):
    base=safe_https(manifest_url)
    raw=fetch_bytes(manifest_url,MAX_MANIFEST)
    data=json.loads(raw.decode("utf-8"))
    if not isinstance(data,dict): raise ValueError("Update manifest must be a JSON object.")
    if data.get("id")!=HALLOWOS_APP_ID: raise ValueError("Only the HallowOS app ID is accepted by Update Center.")
    version=str(data.get("version",""))
    if not re.fullmatch(r"\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?",version): raise ValueError("Invalid semantic version.")
    package_url=str(data.get("package_url",""))
    digest=str(data.get("sha256","")).lower()
    target=safe_https(urljoin(manifest_url,package_url))
    if target.hostname!=base.hostname: raise ValueError("Package must be hosted on the same HTTPS host as the manifest.")
    if not re.fullmatch(r"[a-f0-9]{64}",digest): raise ValueError("Manifest SHA-256 must be a 64-character hex digest.")
    return {"id":HALLOWOS_APP_ID,"version":version,"package_url":target.geturl(),"sha256":digest,
            "release_notes":str(data.get("release_notes",""))[:3000]}

class Handler(BaseHTTPRequestHandler):
    def reply(self,code,payload):
        raw=json.dumps(payload).encode()
        self.send_response(code)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(raw)))
        self.send_header("Access-Control-Allow-Origin","*")
        self.send_header("Access-Control-Allow-Headers","Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods","GET, POST, DELETE, OPTIONS")
        self.end_headers()
        self.wfile.write(raw)
    def authorized(self):
        return secrets.compare_digest(self.headers.get("Authorization",""),"Bearer "+TOKEN)
    def body_json(self,limit=65536):
        n=int(self.headers.get("Content-Length","0"))
        if n<=0 or n>limit: raise ValueError("Invalid request size.")
        return json.loads(self.rfile.read(n).decode("utf-8"))
    def do_OPTIONS(self): self.reply(204,{})
    def do_GET(self):
        if not self.authorized(): return self.reply(401,{"error":"Unauthorized"})
        path=urllib.parse.urlparse(self.path).path
        if path=="/health": return self.reply(200,{"ok":True,"device":DEVICE})
        if path=="/repositories": return self.reply(200,{"repositories":read_repos()})
        if path=="/catalog":
            all_apps=[]; errors=[]
            for repo in read_repos():
                try: all_apps.extend(load_manifest(repo))
                except Exception as e: errors.append({"repository":repo.get("name","Repository"),"error":str(e)})
            return self.reply(200,{"apps":all_apps,"errors":errors})
        if path=="/update-check":
            query=urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            manifest=query.get("manifest",[""])[0]
            if not manifest: return self.reply(400,{"error":"Missing manifest URL."})
            try: return self.reply(200,load_hallowos_update(manifest))
            except Exception as e: return self.reply(400,{"error":str(e)})
        if path=="/rollback-status":
            try:
                meta=json.loads(ROLLBACK_META.read_text())
                valid=ROLLBACK_PACKAGE.is_file() and hashlib.sha256(ROLLBACK_PACKAGE.read_bytes()).hexdigest()==meta.get("sha256")
                return self.reply(200,{"available":bool(valid),"version":meta.get("version"),"message":"Verified recovery package ready." if valid else "Recovery package is missing or failed its checksum check."})
            except Exception:
                return self.reply(200,{"available":False,"message":"No verified recovery package is cached."})
        if path=="/github-update-check":
            try:
                release=github_latest_hallowos_release()
                checksum=fetch_github_release_asset(release["checksum_url"],4096).decode("utf-8",errors="replace")
                match=re.search(r"(?i)\b([a-f0-9]{64})\b",checksum)
                if not match: raise ValueError("GitHub release checksum sidecar is invalid.")
                release["sha256"]=match.group(1).lower()
                return self.reply(200,release)
            except Exception as e: return self.reply(400,{"error":str(e)})
        self.reply(404,{"error":"Not found"})
    def do_POST(self):
        if not self.authorized(): return self.reply(401,{"error":"Unauthorized"})
        path=urllib.parse.urlparse(self.path).path
        try:
            if path=="/rollback-last-update":
                if not ROLLBACK_PACKAGE.is_file() or not ROLLBACK_META.is_file(): raise ValueError("No recovery package is cached.")
                meta=json.loads(ROLLBACK_META.read_text())
                actual=hashlib.sha256(ROLLBACK_PACKAGE.read_bytes()).hexdigest()
                if not secrets.compare_digest(actual,str(meta.get("sha256",""))): raise ValueError("Recovery package checksum failed. Rollback blocked.")
                try: result=subprocess.run(["ares-install","--device",DEVICE,str(ROLLBACK_PACKAGE)],capture_output=True,text=True,timeout=240)
                except FileNotFoundError: return self.reply(500,{"error":"ares-install not found. Configure webOS CLI first."})
                except subprocess.TimeoutExpired: return self.reply(504,{"error":"Rollback installation timed out."})
                if result.returncode: return self.reply(500,{"error":(result.stderr or result.stdout or "Rollback install failed")[-1800:]})
                return self.reply(200,{"ok":True,"version":meta.get("version"),"message":"Recovery package install command completed. Relaunch HallowOS. The TV's package manager must accept the downgrade for rollback to take effect."})
            if path=="/install-github-update":
                obj=self.body_json()
                requested_version=str(obj.get("version","")); requested_tag=str(obj.get("tag_name",""))
                release=github_latest_hallowos_release()
                if release["version"]!=requested_version or release["tag_name"]!=requested_tag:
                    raise ValueError("GitHub latest release changed since the update check. Check again.")
                checksum=fetch_github_release_asset(release["checksum_url"],4096).decode("utf-8",errors="replace")
                match=re.search(r"(?i)\b([a-f0-9]{64})\b",checksum)
                if not match: raise ValueError("GitHub release checksum sidecar is invalid.")
                expected=match.group(1).lower()
                current_version=str(obj.get("current_version",""))
                rollback_info=cache_previous_release(current_version) if current_version else {"available":False,"message":"Current version was not supplied; no rollback package cached."}
                package=fetch_github_release_asset(release["package_url"],MAX_BYTES)
                if not secrets.compare_digest(hashlib.sha256(package).hexdigest(),expected):
                    raise ValueError("GitHub release SHA-256 mismatch. Installation blocked.")
                target=UPLOAD_DIR/("hallowos-github-"+requested_version+".ipk")
                target.write_bytes(package)
                try: result=subprocess.run(["ares-install","--device",DEVICE,str(target)],capture_output=True,text=True,timeout=240)
                except FileNotFoundError: return self.reply(500,{"error":"ares-install not found. Configure webOS CLI first."})
                except subprocess.TimeoutExpired: return self.reply(504,{"error":"GitHub update installation timed out."})
                if result.returncode: return self.reply(500,{"error":(result.stderr or result.stdout or "GitHub update install failed")[-1800:]})
                return self.reply(200,{"ok":True,"message":"GitHub release downloaded, SHA-256 verified and installed. "+rollback_info.get("message","")+" Relaunch HallowOS to load the new version.","rollback":rollback_info,"output":(result.stdout or "")[-1200:]})
            if path=="/repositories/trust":
                obj=self.body_json()
                url=str(obj.get("url","")).strip()
                trusted=bool(obj.get("trusted",False))
                repos=read_repos()
                found=False
                for repo in repos:
                    if repo.get("url")==url:
                        repo["trusted"]=trusted
                        found=True
                        break
                if not found: raise ValueError("Repository not found.")
                write_repos(repos)
                return self.reply(200,{"ok":True,"trusted":trusted})
            if path=="/repositories":
                obj=self.body_json()
                url=str(obj.get("url","")).strip()
                p=safe_https(url)
                # Fetch and validate the manifest before saving the source.
                repo={"url":url,"name":p.hostname}
                apps=load_manifest(repo)
                if not apps: raise ValueError("Manifest loaded but contains no valid app packages.")
                repos=read_repos()
                if any(x["url"]==url for x in repos): return self.reply(409,{"error":"Repository already added."})
                repos.append(repo); write_repos(repos)
                return self.reply(200,{"ok":True,"repository":repo,"app_count":len(apps)})
            if path=="/install-update":
                obj=self.body_json()
                manifest_url=str(obj.get("manifest_url",""))
                requested_version=str(obj.get("version",""))
                update=load_hallowos_update(manifest_url)
                if update["version"]!=requested_version: raise ValueError("Release version changed since the update check. Check again.")
                package=fetch_bytes(update["package_url"],MAX_BYTES)
                if not secrets.compare_digest(hashlib.sha256(package).hexdigest(),update["sha256"]):
                    raise ValueError("Package SHA-256 did not match the release manifest. Installation blocked.")
                target=UPLOAD_DIR/("hallowos-"+re.sub(r"[^A-Za-z0-9.-]","_",update["version"])+".ipk")
                target.write_bytes(package)
                try: result=subprocess.run(["ares-install","--device",DEVICE,str(target)],capture_output=True,text=True,timeout=240)
                except FileNotFoundError: return self.reply(500,{"error":"ares-install not found. Configure webOS CLI first."})
                except subprocess.TimeoutExpired: return self.reply(504,{"error":"Update installation timed out."})
                if result.returncode: return self.reply(500,{"error":(result.stderr or result.stdout or "Update install failed")[-1800:]})
                return self.reply(200,{"ok":True,"message":"HallowOS package installed; relaunch the app to load the new version.","output":(result.stdout or "")[-1200:]})
            if path=="/install-remote":
                obj=self.body_json()
                app_id=str(obj.get("id",""))
                version=str(obj.get("version",""))
                if not re.fullmatch(r"[A-Za-z0-9._-]{1,160}",app_id): raise ValueError("Invalid app ID.")
                match=None
                for repo in read_repos():
                    for app in load_manifest(repo):
                        if app["id"]==app_id and app["version"]==version:
                            match=app; break
                    if match: break
                if not match: raise ValueError("Package is no longer present in a configured repository.")
                source=next((r for r in read_repos() if r.get("url")==match.get("repo_url")),None)
                if not source or not source.get("trusted",False):
                    raise ValueError("Repository is not trusted. Trust it in HallowOS before installing packages.")
                data=fetch_bytes(match["package_url"],MAX_BYTES)
                digest=hashlib.sha256(data).hexdigest()
                if not secrets.compare_digest(digest,match["sha256"]):
                    raise ValueError("Package SHA-256 did not match the repository manifest. Install blocked.")
                target=UPLOAD_DIR/(re.sub(r"[^A-Za-z0-9._-]","_",app_id)+"-"+version+".ipk")
                target.write_bytes(data)
                try:
                    result=subprocess.run(["ares-install","--device",DEVICE,str(target)],capture_output=True,text=True,timeout=180)
                except FileNotFoundError:
                    return self.reply(500,{"error":"ares-install not found. Configure webOS CLI first."})
                except subprocess.TimeoutExpired:
                    return self.reply(504,{"error":"Install command timed out."})
                if result.returncode: return self.reply(500,{"error":(result.stderr or result.stdout or "Install failed")[-1800:]})
                return self.reply(200,{"ok":True,"message":"Package installed and SHA-256 verified.","output":(result.stdout or "")[-1200:]})
            if path=="/install":
                query=urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
                name=query.get("name",["package.ipk"])[0]
                if not re.fullmatch(r"[A-Za-z0-9._-]{1,120}\.ipk",name,re.I): raise ValueError("Invalid package filename.")
                length=int(self.headers.get("Content-Length","0"))
                if length<=0 or length>MAX_BYTES: return self.reply(413,{"error":"Package must be between 1 byte and 200 MB."})
                data=self.rfile.read(length)
                if len(data)!=length: raise ValueError("Incomplete upload.")
                target=UPLOAD_DIR/name; target.write_bytes(data)
                result=subprocess.run(["ares-install","--device",DEVICE,str(target)],capture_output=True,text=True,timeout=180)
                if result.returncode: return self.reply(500,{"error":(result.stderr or result.stdout or "Install failed")[-1800:]})
                return self.reply(200,{"ok":True,"message":"Installed via ares-install on "+DEVICE})
            self.reply(404,{"error":"Not found"})
        except Exception as e:
            self.reply(400,{"error":str(e)})
    def do_DELETE(self):
        if not self.authorized(): return self.reply(401,{"error":"Unauthorized"})
        try:
            obj=self.body_json()
            url=str(obj.get("url",""))
            repos=[r for r in read_repos() if r.get("url")!=url]
            write_repos(repos)
            self.reply(200,{"ok":True,"repositories":repos})
        except Exception as e: self.reply(400,{"error":str(e)})
    def log_message(self,fmt,*args): print("%s - %s"%(self.address_string(),fmt%args))

print("\\nHallowOS Store Bridge 0.8.0")
print("Device profile:",DEVICE," | Port:",PORT)
print("Access token (paste into HallowOS):",TOKEN)
print("Add HTTPS JSON manifests from publishers you trust. Keep this terminal open.")
print("Never expose port 8765 to the public internet. Ctrl+C stops the bridge.\\n")
ThreadingHTTPServer((HOST,PORT),Handler).serve_forever()
