# Companion robot bundle

`../companion-robot.js` (the 3D white robot in the Home hero) is built from this folder.
The site itself stays static; only run this if you change the robot.

```
cd companion
npm install
npm run build      # writes ../companion-robot.js
```

- `companion-robot.tsx` is the React Three Fiber component (unchanged from 21st.dev).
- `main.tsx` mounts it into `#companion-robot-root` and sets the title/tagline/LED colour.
- `three` is left external, so the bundle shares the three.js r160 from the page's import map.
- After rebuilding, bump `companion-robot.js?v=N` in `index.html` so browsers fetch the new file.
