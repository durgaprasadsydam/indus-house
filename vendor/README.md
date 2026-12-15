# Vendored libraries

## locomotive-scroll.min.js

- Package: `locomotive-scroll` 5.1.2 (MIT, https://github.com/locomotivemtl/locomotive-scroll), file `bundled/locomotive-scroll.min.js`.
- This build includes Lenis 1.3.27 (MIT, https://github.com/darkroomengineering/lenis) and exposes the global `LocomotiveScroll`.
- Its required CSS (`bundled/locomotive-scroll.css`) is inlined in `site.css` under "Smooth scrolling".
- To upgrade: `npm pack locomotive-scroll@<version>`, copy `bundled/locomotive-scroll.min.js` here, refresh the CSS block in `site.css`, update the version above and run `npm run review`.
