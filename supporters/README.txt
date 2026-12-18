Monthly supporters shown on the supporters wall (#support).

Add someone with:
  python3 add_supporter.py "Their name" path/to/picture.jpg [--url https://their.link]

That saves a 256x256 PNG here and appends an entry to supporters.json:
  {"name": "Their name", "image": "supporters/their-name.png", "url": "https://their.link", "since": "2026-12-18"}

To remove someone, delete their entry and their PNG. Only .png and .svg images pass stage_public.py.
