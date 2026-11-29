# HallowOS

A TV-first webOS dashboard and launcher project by IGN1TE.

**Current app version:** 3.2.0  
**webOS app ID:** `com.ign1te.hallowos`  
**Target:** LG webOS televisions

## Project status

The HallowOS 3.2.0 source package is prepared separately. The repository's release workflow is in place, but the application source files must be uploaded to the repository root before a tagged GitHub release can build an installable IPK.

Expected root files:

- `appinfo.json`
- `index.html`
- `styles.css`
- `app.js`
- `hallowos_bridge.py`
- `assets/icon.png`

## Build locally

Install the webOS CLI, then run from the application directory:

```bash
ares-package .
```

Install to a configured webOS device:

```bash
ares-install --device lg-tv ./com.ign1te.hallowos_3.2.0_all.ipk
ares-launch --device lg-tv com.ign1te.hallowos
```

Use the actual filename produced by `ares-package` if it differs.

## GitHub releases

The workflow at `.github/workflows/release.yml` is configured to build an IPK when a version tag such as `v3.2.0` is pushed. It publishes the IPK and a SHA-256 checksum as release assets.

Do not create the first version tag until the application source files are present at the repository root.

## Important limitations

HallowOS is a regular sandboxed webOS application. It does not replace LG's system launcher or grant root access. Features that depend on privileged system access or unavailable webOS APIs may not work on every TV or firmware version.
