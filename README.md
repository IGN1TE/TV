# HallowOS 3.2.0 — LG webOS TV launcher suite

## Implemented
- Multi-page launcher: Home, Apps, Settings, Security, Network, System, Developer, Activity, Files
- Directional spatial focus navigation for remote/keyboard arrows
- Enter/OK activation and Back/Escape to Home
- Local preference toggles
- App library screen with an attempted `com.webos.applicationManager/listApps` request
- App launch requests via `com.webos.applicationManager/launch`
- Explicit unavailable/error states when the service bridge or permissions are blocked

## Important
This is an ordinary webOS application. It is not a replacement for LG's system launcher and has no root privileges. The app-manager Luna calls are attempted only when the user opens Apps or selects a shortcut; actual availability depends on the TV's webOS version, app permissions, and runtime bridge. No firmware or protected system files are changed.

## Package
From this folder, using a configured LG webOS TV CLI:

```bash
ares-package .
```

Install the generated IPK:

```bash
ares-install --device lg-tv ./<generated-package-name>.ipk
```

Launch:

```bash
ares-launch --device lg-tv com.ign1te.hallowos
```

If your CLI reports a missing device or profile issue, keep the existing `lg-tv` device profile and use the webOS TV SDK's supported commands. Do not switch the device profile to webOS OSE.


## 0.3.0 visual update
- Refined 1920×1080 proportions to more closely match the supplied HallowOS reference.
- Icon-only top navigation with active purple glow and underline.
- Updated gradient tiles, glass panels, spacing, typography, and dashboard balance.


## 0.4.0 motion update
- Subtle animated ambient light and background wave movement.
- Smooth page transitions and staggered dashboard panel entrances.
- Tactile hover, focus, and press feedback for tiles, navigation, and app cards.
- Soft pulsing status indicators.
- Honors the operating system's reduced-motion preference and the in-app Reduce motion setting.


## 0.5.0 — App Store and Retro Arcade
- Added HallowOS Store catalog with search and category filters.
- Added app cards for streaming, media, utilities and gaming.
- Launch action is wired for the YouTube app ID; other entries are discovery/details cards and are not falsely presented as installable.
- Added Retro Arcade library covering Nintendo, PlayStation, Sega and other classic systems.
- Emulator status labels are guidance only, not verified compatibility claims for this TV.
- No ROMs, BIOS files, copyrighted games, or third-party packages are bundled.


## 0.6.0 — App and emulator installation workflows

### App package installation
A normal webOS app cannot silently install arbitrary IPK files. HallowOS now includes a user-approved local bridge workflow:
1. On the Mac with webOS CLI and the `lg-tv` device profile, run `python3 hallowos_bridge.py`.
2. Copy the printed token and enter it in HallowOS Package Installer along with the Mac's LAN IP.
3. Test connection, select a trusted `.ipk`, and explicitly choose Upload & install.
4. The bridge invokes `ares-install --device lg-tv` without shell interpolation.

The bridge is LAN-only by design, uses a random bearer token, restricts uploads to `.ipk` files, and caps uploads at 200 MB. Stop it with Ctrl+C. Do not expose port 8765 to the internet.

### Emulator launch workflow
Retro Arcade now allows an app ID to be entered for an emulator already installed on the TV and sends a webOS application-manager launch request. This does not install an emulator or load ROMs. App IDs and launch support vary by emulator. ROM/BIOS selection and emulator-specific game launching remain dependent on the installed emulator's supported interface.


## 0.7.0 — Polished HallowOS Store
- Reworked the Store landing page with featured hero, category strip, search, sort, and favourites.
- Added app detail dialogs with clear launch/install availability messaging.
- Added persistent favourites using local storage.
- Added navigation shortcuts to installed apps and the IPK package installer.
- Kept the catalog honest: entries without verified app IDs or package URLs are details-only; no fabricated download links or silent installs.


## 0.8.0 — Live Store backend and update workflow

- Added a user-managed HTTPS repository manager to the Store.
- Added live catalog refresh and source removal.
- Added explicit install/update confirmation for each remote package.
- The Mac bridge validates manifest structure, requires HTTPS, restricts package downloads to the repository's hostname, limits manifest/package sizes, verifies SHA-256 before install, then invokes `ares-install --device lg-tv`.
- Repository URLs are stored in `~/.hallowos-repositories.json` with owner-only file permissions where supported.
- No repository is preloaded. Add only a source you independently trust. SHA-256 confirms file integrity against the manifest but does not prove publisher identity; HTTPS and source trust remain important.
- Update listing is version-based catalog discovery; installed app version comparison is not yet guaranteed because webOS app-list responses vary by firmware.


## 0.9.0 — Retro Arcade full library
- Rebuilt Retro Arcade with Game Library, Systems & Emulators, Controller Setup and Play Activity tabs.
- Added multi-file local ROM filename import for common extensions, system guessing, local game library metadata and favourites.
- Added per-system emulator app ID profiles and launch requests for installed emulator apps.
- Added controller profile preferences (name, connection and preferred layout).
- Added recent emulator-launch history.
- Important sandbox limitation: browser file selection records metadata only; it does not persist or expose the ROM file path to another app. The Launch action opens the configured emulator, where the user selects the game. No ROMs, BIOS files or emulators are bundled. Actual controller mapping remains inside the emulator.


## 1.0.0 — Theme Studio
- Added a dedicated Theme Studio page with six palette presets: Hallow, Arctic, Emerald, Sunset, Monochrome and Ocean.
- Added five ambient wallpaper styles and optional custom PNG/JPEG/WebP wallpaper upload (2 MB maximum).
- Added accent colour picker, ambient animation toggle, compact UI, reduce motion and large focus controls.
- Settings persist locally on the TV using localStorage; theme applies across the launcher.
- Custom wallpaper data is stored locally when Apply & Save is selected. Large images may exceed local browser storage quota; use a smaller image if saving fails.
- Theme controls style HallowOS only and do not alter LG webOS system settings or the TV's stock launcher.


## 1.1.0 — Home Launcher 2.0
- Added a dedicated Home Launcher page and navigation shortcut.
- Pin apps by selecting them from the installed-app list or entering a webOS app ID manually.
- Reorder favourites, unpin apps, search favourites and installed apps, and launch apps from the TV interface.
- Added recently opened app history with one-click relaunch and clear-history control.
- Favourites and recent history persist locally using localStorage.
- The installed-app list still relies on the public webOS application-manager API; some webOS versions may restrict access. Manual app IDs provide a fallback, but a launch request can still be denied by webOS.
- No changes to LG's stock launcher or system-level settings are made.


## 1.2.0 — Polished Customization
- Expanded Theme Studio with dashboard layout controls.
- Show or hide the home-screen Favourites, Live Activity, Service Status, and Connection panels.
- Reorder the five home shortcut tiles using remote-friendly up/down controls.
- Save and reset the home layout independently of the colour/theme settings.
- Layout preferences persist locally on the TV through localStorage.
- These controls customize the HallowOS app dashboard only; they do not replace or alter LG's stock launcher.


## 1.3.0 — Full Update Center
- Added a dedicated Update Center page with current build, HTTPS release manifest entry, check status, release notes, and install action.
- Update manifests must identify `com.ign1te.hallowos`, use semantic versioning, provide an HTTPS package URL hosted on the same hostname, and include a SHA-256 digest.
- Extended the Mac bridge with authenticated `/update-check` and `/install-update` endpoints.
- The bridge re-fetches the manifest at install time, checks the requested version, downloads the package, verifies SHA-256, and invokes `ares-install` for the configured `lg-tv` device.
- The Update Center reuses the Mac bridge host, port, and token configured in Package Installer. Start the bridge on the Mac and connect it over the private home LAN.
- No public update feed is preconfigured. Users must supply a trusted release manifest URL. SHA-256 protects package integrity against the supplied manifest but does not independently authenticate the publisher.
- The Update Center only installs the HallowOS package ID; it does not update LG firmware, replace the stock launcher, or bypass webOS security.
- After a successful install command, close and relaunch HallowOS. The app cannot verify its own successful restart from within the old running instance.


## 1.4.0 — Security Center
- Replaced the basic Security page with a local Security Center and explicit scope disclosure.
- Added on-demand checks for legacy saved bridge-token presence, saved bridge host/HTTP transport, saved update-manifest HTTPS, theme-settings JSON integrity, app privilege boundary, and update package hash workflow.
- Added JSON security report export and a confirmed action to forget saved Mac bridge credentials.
- HallowOS no longer saves the bridge bearer token in localStorage. On startup it clears the legacy `hallowos-bridge-token` value; the user must re-enter the token when using the bridge.
- Host and port remain locally saved for convenience. The Mac bridge still uses HTTP on the private LAN and bearer-token authentication; do not expose port 8765 to the internet or use it on an untrusted network.
- Security checks are local configuration checks only. They do not scan firmware, other apps, network ports, or protected TV system files and do not constitute an antivirus or penetration test.


## 1.5.0 — Performance Center
- Added a Performance Center page with an on-demand local runtime responsiveness sample.
- Displays browser-reported JavaScript heap size where exposed, estimated web storage use/quota where supported, resource timing entry count, logical CPU count, device-memory hint, online indicator, reduced-motion preference, and API support.
- Adds a short local diagnostics history and clear-results action.
- Tests run only when requested and do not upload benchmark data.
- Measurements are browser/runtime hints, not TV CPU/GPU utilization, temperature, system memory, or a hardware benchmark. Some webOS browser APIs may be unavailable.
- Performance guidance links to Theme Studio for reduced animation and motion settings.


## 1.6.0 — Unified Feature Suite
- Combined the remaining planned feature areas into one release: expanded Smart Dashboard widgets, File Manager, Media Center, Remote Hub, Advanced App Manager controls, and the existing Performance Center as the System Monitor.
- Smart Dashboard adds local date/time, app-library status, and shortcuts to major HallowOS areas.
- File Manager accepts user-selected files, shows names/types/sizes, and provides download-copy and Media Center handoff. It cannot browse arbitrary USB or protected TV folders.
- Media Center provides local HTML5 audio/video playback for files the user selects. Codec support depends on the TV browser.
- Remote Hub adds a visual directional control ring and quick navigation. It controls HallowOS focus/navigation only; it is not an IR/Bluetooth/CEC remote.
- Advanced App Manager enriches the installed-app list with launch, pin-to-favourites and app-ID copy actions. It does not uninstall or modify system apps.
- Performance Center serves as the System Monitor for browser-exposed runtime metrics. Hardware CPU/GPU temperatures and system-wide load remain unavailable through the ordinary app sandbox.
- No privileged APIs, firmware modifications, network scanning, or root operations are introduced.


## 1.7.0 — Steam Gaming Hub
- Added a Steam Gaming Hub setup/launch page for Moonlight TV + Sunshine.
- Launches the native Moonlight TV app by app ID `com.limelight.webos` if installed and if webOS permits the app-manager request.
- Added local PC host address storage, official Moonlight TV and Sunshine links, pairing instructions, and conservative starter streaming profiles.
- The page does not implement the GameStream/Steam Remote Play transport. Native Moonlight TV performs video decoding, streaming and controller input; Sunshine runs on the PC.
- No claim of zero latency; network and device configuration determine actual performance.


## 1.8.0 — Complete HallowOS Feature Suite
- Home Studio 3.0: local dashboard panel visibility controls and shortcuts.
- Repository Manager: save/remove HTTPS catalog addresses, import/export repository lists, reject credentials and non-HTTPS URLs. Does not automatically trust or fetch repositories.
- Gaming Center: central links to Steam Gaming Hub, Retro Arcade, controller preferences and installed apps.
- Entertainment Center: local Media Center shortcut, Jellyfin server address storage/open, Plex web shortcut. Credentials remain with the media provider.
- Advanced Control Center: on-demand browser capability and storage checks with JSON report export. Does not scan firmware, LAN devices or protected TV files.
- Smart Home Hub: save and open a user-provided Home Assistant URL. No access tokens/passwords are stored by HallowOS.
- All new settings are local to the HallowOS app. These are standard webOS app features and do not replace LG's system launcher or bypass platform permissions.


## 1.9.0 — Store 2.0
- Rebuilt curated Store listings with provider, platform, availability category and compatibility notes.
- Added Discover, TV Apps, Community and Experimental browsing modes, plus richer category/search/sort/favourites workflows.
- Added explicit installed-app refresh and detected-installed badges when the webOS app manager responds.
- Reworked details panel to show provider/platform/status, compatibility notes, launch shortcuts and official website links where available.
- Clarified that TV app availability is checked through LG's own app store; HallowOS does not claim to install commercial apps.
- Added search and sorting for repository-backed package catalog results.
- Successful repository installs trigger an installed-app refresh.
- Repository package installation continues to require the private Mac bridge and SHA-256 validation. HallowOS does not preload third-party repositories or imply that a saved URL is trusted.


## 2.0.0 — HallowOS Command Deck
- Added a global command palette with page search and quick actions. Open it from the top bar or press Ctrl/Command+K on a keyboard; Magic Remote users can select the visible command control.
- Added Backup & Restore for portable HallowOS local preferences, favourites, theme and other supported settings. Backup JSON is generated locally and validated before restore.
- Backup deliberately excludes bridge tokens, passwords, secrets, media files, ROMs and protected TV data. Restore only accepts the HallowOS backup schema and a strict `hallowos-` key whitelist.
- Added local storage estimate and a confirmed HallowOS-only data reset. Reset does not uninstall apps or reset webOS.
- Added keyboard navigation in the command palette (Up/Down/Enter/Escape), click-outside dismissal and accessible dialog labels.
- This remains a normal sandboxed webOS app. It does not replace LG Home, grant root access, or bypass webOS permissions.

### 2.0.0 validation
- JavaScript syntax checked with `node --check app.js`.
- Python bridge syntax checked with `py_compile`.
- Backup import/export uses a strict schema, size limit and key/value validation.
- ZIP archive integrity verified before release.


## 2.1.0 — All-in-one dashboard, app control and gaming expansion

### Dashboard
- Adds a browser connectivity hint to the Home dashboard. It reports only `navigator.onLine`; it is not a Wi-Fi signal, internet reachability, or router diagnostic.
- Online/offline events update the indicator while HallowOS is open.

### App control
- Adds local Launch Profiles to the installed-app page.
- Save a friendly label and a webOS application ID, launch a saved profile, or remove it.
- Profile names and IDs are validated and limited to 30 entries.
- Profiles do not install apps, elevate privileges, or bypass webOS application-manager permissions.

### Gaming
- Adds Balanced, Quality and Responsive streaming presets.
- Adds a controller preference selector for DualSense, Xbox, generic Bluetooth or unpaired controllers.
- Presets and controller preference are saved locally. They are guidance only; HallowOS does not change Moonlight's decoder, bitrate, Bluetooth pairing or Sunshine configuration.

### Customization
- Retains Theme Studio's six palettes, accent colour, five ambient wallpapers, and user wallpaper import.
- Retains Home Studio dashboard visibility and shortcut customization.
- Theme and wallpaper data remain local to the HallowOS app.

### Backup compatibility
- The 2.0 backup format remains schema 1 and is still accepted by 2.1.
- Backup exports now identify the application as 2.1.0.
- App launch profiles and gaming preferences use HallowOS-prefixed local keys and are included in ordinary HallowOS backups.
- Credentials and token-like keys remain excluded from backup export.

### Safety and platform limitations
- This is a normal sandboxed webOS application, not a jailbreak, root shell, system launcher replacement, or firmware modification.
- Network status is a browser hint only.
- App launch depends on the TV's application manager and permissions.
- Gaming presets do not promise a particular latency or stream quality.


## 2.2.0 — Visual refresh, local automation, app discovery and diagnostics

### Visual system
- Refines page transitions, glass surfaces, keyboard focus states, and control feedback.
- Honors reduced-motion settings and system reduced-motion preference.
- Existing Theme Studio palettes, accent colour, wallpaper selection/import, Home Studio layout, and command palette remain available.

### Local automation and startup
- Adds a startup-page preference for Home, Launcher, Apps, Gaming, or Store.
- Adds up to 10 scheduled local reminders.
- Reminders are checked while HallowOS is open and when it becomes visible again.
- No background service, OS notification, wake timer, or off-app execution is provided. A reminder may be missed if webOS suspends or closes HallowOS.

### App discovery
- Retains Store 2.1's curated catalogue, search, category/provider filtering, availability notes, favourites, official links, and trusted HTTPS repository workflow.
- App installation still requires a compatible package and the configured local Mac bridge. Curated listings are not all installable packages.

### Diagnostics
- Adds a browser-reported network quality hint when the Network Information API exists.
- The hint may include effective connection type, estimated downlink and round-trip time.
- This is not a speed test, Wi-Fi signal measurement, LAN scan, or verified internet connectivity test. The API is not exposed on many webOS browser builds.
- Existing bounded runtime responsiveness, browser storage and resource diagnostics remain.

### Backup and privacy
- Startup preferences and reminder data use HallowOS-prefixed local storage keys and are included in HallowOS backup export.
- Restore remains limited to validated HallowOS-prefixed settings and excludes token/password/secret/credential-like keys.
- Reminders contain only a label and local timestamp.

### Platform boundaries
- HallowOS remains a regular sandboxed webOS app, not a jailbreak, firmware modification, root tool, or replacement for LG Home.
- Startup selection only chooses the first HallowOS page after app launch; it cannot change the TV's system startup behavior.
- Local reminders do not run in the background.
- Network diagnostics depend on browser API support.


## 2.4.0 — TV-first home experience and quick control center

### Home experience
- Adds a dedicated welcome/action strip to the Home dashboard.
- Adds four entertainment destinations: installed streaming apps, Media Center, Steam Gaming Hub, and Gaming Center.
- Adds a Recently Opened strip sourced from the existing local launcher history. Selecting a recent entry sends the same webOS launch request used by the app launcher.
- Existing home tiles, favourites, local activity, service status and dashboard widgets remain available.

### Quick settings
- Adds a slide-in Quick Settings panel accessible from the top bar and Home dashboard.
- Includes current local time, browser online/offline hint, app version and shortcuts to Launcher, Gaming, Entertainment, Network, Appearance and Settings.
- Quick Settings only navigates HallowOS pages and does not alter LG system settings.

### Universal app launcher
- Existing launcher search, installed-app refresh, pinned favourites, recent history and manual app-ID support are surfaced more prominently through the new Home entry points.
- Launch requests remain dependent on webOS application-manager access and installed app IDs.

### Entertainment hub
- Home entertainment cards route into the existing app library, Media Center, Steam Gaming Hub and Gaming Center.
- Plex, Jellyfin and Home Assistant configuration remain in Entertainment Center / Smart Home Hub.
- HallowOS does not embed commercial streaming playback or replace native provider apps.

### Compatibility and limitations
- This is a regular sandboxed webOS app, not a system launcher replacement, root tool, jailbreak, or firmware modification.
- The Quick Settings panel is an in-app panel. It is not the LG system quick settings menu.
- The Home page's recent-app strip uses HallowOS's own launch history and may not reflect apps opened outside HallowOS.


## 3.0.0 — Definitive feature pass

### Command Centre
- Adds a central diagnostics page for HallowOS session uptime, browser-exposed JavaScript heap (when supported), approximate HallowOS localStorage use, browser connectivity hints, app discovery count, and optional private Mac bridge health.
- Displays browser/runtime details and clearly states access boundaries. It does not claim TV CPU/GPU temperature, kernel telemetry, root privileges, Wi-Fi signal strength, or system process access.

### Universal App & Home Manager
- Adds app categories and category filtering to the installed-app library.
- Adds local hide/unhide controls. Hiding affects HallowOS app lists only; it does not uninstall, disable, or modify the underlying webOS app.
- Keeps favourites, manual app IDs, launch profiles, recent history, and reorderable pinned apps.

### Homebrew & Plugin Ecosystem
- Adds explicit per-repository trust controls. A repository must be deliberately trusted before its packages can be installed from HallowOS.
- Trust decisions are local to this HallowOS installation and can be revoked. Removing a repository also revokes its trust.
- Package installs still require confirmation and the bridge's SHA-256 verification. A trusted repository is not a guarantee that its packages are safe or compatible.

### Validation and boundaries
- JavaScript syntax, Python bridge syntax, HTML structure, metadata version, and ZIP integrity checked for this build.
- HallowOS remains a sandboxed webOS application. No root access, system launcher replacement, firmware modifications, or protected system-file access is added.


## 3.1.0 — GitHub updater

- Update Center now includes a one-click checker for the latest stable GitHub release at `IGN1TE/TV`.
- The Mac bridge checks the official GitHub Releases API and requires `HallowOS-VERSION.ipk` plus `HallowOS-VERSION.ipk.sha256`.
- Before installation, the bridge rechecks the latest release tag, downloads the package, verifies SHA-256 and then invokes `ares-install`.
- Custom HTTPS manifest updates remain available.
- The GitHub updater requires the updated `hallowos_bridge.py` to be running on the Mac.
- A GitHub release publishing workflow is supplied in `.github/workflows/release.yml`.
- The app source is now present in the repository root on `main` (`appinfo.json`, `index.html`, `styles.css`, `app.js`, and `hallowos_bridge.py`).
- The updater expects release assets named `HallowOS-VERSION.ipk` and `HallowOS-VERSION.ipk.sha256`.
- Before publishing, ensure the icon referenced by `appinfo.json` exists at `assets/icon.png`; the current GitHub file check did not find that asset.


## 3.2.0 — Update safety and remote validation

- GitHub update installation now creates a local pre-update snapshot of HallowOS preferences before calling the Mac bridge. Bridge tokens, passwords, secrets and credentials are excluded.
- Backup & Restore includes a one-click restore action for the automatic pre-update settings snapshot. Restoring preferences requires a reload to apply all settings.
- Before installing a GitHub update, the Mac bridge attempts to fetch the currently installed version's published IPK and SHA-256 sidecar from the official `IGN1TE/TV` release, verifies the digest, and caches it as the last-known-good package. If that exact release is not published, settings backup still proceeds and the UI reports that no binary rollback package was cached.
- Update Center can check for the cached recovery package and request reinstallation. The webOS package manager may reject downgrades; the bridge reports that honestly. If HallowOS cannot launch, the cached IPK is at `~/HallowOS-Install-Queue/hallowos-last-known-good.ipk` on the Mac and can be reinstalled manually with `ares-install --device lg-tv <path>`.
- Remote Hub includes a local focusability audit and a manual Magic Remote test checklist. This is not a physical remote certification; actual arrow, wheel, OK and Back behaviour must be checked on the TV.
- The release workflow now checks the app entry point, stylesheet, JavaScript, referenced icon, and tag/version match before packaging. TV installation, downgrade acceptance and physical Magic Remote operation are not claimed as tested.
