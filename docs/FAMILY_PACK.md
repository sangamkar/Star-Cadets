# Private family pack

Put private touches in `family-pack/` at the repository root. The whole folder is ignored by Git.

```json
{
  "cadetName": "Cadet Nova",
  "clips": { "cheer": "audio/woohoo.m4a" }
}
```

The `cheer` clip plays on the biggest moments: landing on the Moon and finding a new part. Keep clips short (one or two seconds).

Set `VITE_FAMILY_PACK=1` when starting Vite or building a private copy. The build then includes the pack in `dist` and the offline cache, so keep that build private. Leave the flag off for a public build.
