# Private family pack

Place the following in family-pack/manifest.json at the repository root. The entire directory is ignored by Git.

```json
{
  "cadetName": "Cadet Nova",
  "lines": { "name": "audio/welcome.m4a" },
  "art": { "planet.earth": "art/earth.png" }
}
```

Set VITE_FAMILY_PACK=1 when starting Vite or building a private copy. The build includes the pack in dist and the offline cache. Keep that build private. Omit the flag for a public build. Paths are relative to the pack. Missing clips use device narration, and missing art uses the generated planet. Select Next without choosing a name to use the pack default.
