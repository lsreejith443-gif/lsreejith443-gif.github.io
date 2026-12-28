# Sreejith L | Resume

[Read the public PDF](https://lsreejith443-gif.github.io/resume/Sreejith-L-Resume.pdf) · [Edit the data](resume.json) · [Layout code](build.py)

## Update the resume

1. Open `resume.json` in a text editor. Change the text inside quotes and save as UTF-8. Keep the commas between items. This folder is public.
2. On Sreejith’s Windows computer, double-click `Build-Resume.cmd`. It uses the installed Codex Python runtime. If that is unavailable, follow the Python instructions below.
3. Open `Sreejith-L-Resume.pdf` and check the text, dates and links. The builder reduces spacing first and keeps body text at 10 points or larger. If the content is too long, it leaves your previous PDF intact and reports an error.
4. To publish, open [the resume folder on GitHub](https://github.com/lsreejith443-gif/lsreejith443-gif.github.io/tree/main/resume). Choose **Add file → Upload files**. Upload the updated JSON and PDF together, with their original names. Commit to main or merge a reviewed pull request. GitHub Pages serves the new PDF at the same address.

Editing the JSON by itself does not refresh the website. You must build and upload the PDF too. The script never pushes changes on its own.

## Projects, experience and hackathons

Copy a full entry from the projects list and edit its title, tools, links and bullets. Use only publicly shareable details. Put the most relevant entries first. Empty lists are omitted from the PDF.

For a competition, replace the empty hackathons list with a block like this. Replace all example text with actual details and use a public proof link.

```json
"hackathons": [
  {
    "title": "Event name and result",
    "tools": "Month year | Team or organizer",
    "links": {"Result": "https://example.com/results"},
    "bullets": ["Describe your own contribution and the outcome."]
  }
]
```

For work experience, use the same format under `experience`. Use the role and employer as the title and put dates in `tools`. A link is optional. For a verified award or course, copy an entry in `training`. Replace "In progress" in the education section when your graduation date is confirmed.

## Build with Python

Run these commands from this folder with Python 3.10 or later. On macOS or Linux, substitute python3 for python.

```sh
python -m pip install -r requirements.txt
python build.py
```

Keep the base filename unchanged because the portfolio links to it. The template uses standard PDF fonts for English text and a single column. Use a Unicode font before adding text in other scripts.
