# Bonsai

**A folder for the project. A number for the post. A perfectly good reason to count from one.**

Bonsai is a small Node.js CLI for publishing Wowland projects on Wowpolis. Give it a folder and it takes care of the sprite, description, links, Python examples and changelog. If all you forgot was a period in the third post, you can fix the third post.

We built Bonsai for Wowpolis. You can use it with another site, too. It needs a compatible Supabase setup with the same three database functions (`bonsai_read`, `bonsai_publish` and `bonsai_post`) and a site that can display the projects. A fresh Supabase project on its own won’t do the trick.

[Get started](#get-started) · [A quick example](#a-quick-example) · [The project folder](#the-project-folder) · [Work with posts](#work-with-posts) · [Update a project](#update-a-project) · [Reference](#reference) · [Good to know](#good-to-know)

## Get started

Use Node.js 24.15 or a newer 24.x release. Install the dependencies with `npm ci` and run `npm link` once from the directory containing Bonsai's `package.json`. Keep that directory around. The link points to it.

Run `bonsai` on its own for the interactive menu. Use the arrow keys to move, Enter to select and Ctrl+C to quit. If you already know what you want, give Bonsai the command directly.

```sh
bonsai help
bonsai version
```

Both work offline. So do `-h` and `-v`. To manage projects, set these two variables in the terminal where you run Bonsai.

| Environment variable | Value |
|---|---|
| `URL` | Your project URL, such as `https://your-project.supabase.co` |
| `KEY` | A Supabase secret key for Bonsai, or a legacy `service_role` key |

> [!IMPORTANT]
> Keep the secret key in your terminal environment. Leave it out of project files, command arguments and the website. Use a shell session dedicated to Bonsai. The names are short, and other tools may read them too.

## A quick example

Suppose you have a folder called `Cool` with the eight files below and an empty changelog. From the directory containing it, run

```sh
bonsai project Cool
bonsai post info Cool "Version 1.0 is here."
bonsai post info Cool "Added a CSV reader."
bonsai post warn Cool "Back up your index before upgrading."
bonsai log warn Cool
```

You get one line.

```text
#3 "Back up your index before upgrading."
```

Where did the first two posts go? Nowhere. You asked for warnings. The number belongs to the post in the full changelog, so you can edit it directly.

```sh
bonsai post edit Cool:3 "Back up index.db before upgrading."
bonsai log Cool
```

```text
#1 "Version 1.0 is here."
#2 "Added a CSV reader."
#3 "Back up index.db before upgrading."
```

The third post is still a warning. Only the wording changed.

## The project folder

The folder name becomes the project name on Wowpolis. For `Cool`, these are the files Bonsai reads.

| File | What goes in it |
|---|---|
| `sprite.png` | A still PNG, ideally 864 × 1156 pixels, with transparent margins |
| `resume.txt` | The description displayed beside the sprite |
| `github.txt` | A repository URL, for example `https://github.com/Wowpolis/Cool` |
| `pindex.txt` | A package URL, for example `https://pypi.org/project/wowland-cool/` |
| `foo.py` | The first Python example |
| `bar.py` | The second Python example |
| `baz.py` | The third Python example |
| `change.json` | The initial changelog. Use `[]` to start empty. |

Save text files as UTF-8. Put one URL in each link file. The PyPI example above gives Wowpolis the installation command `pip install wowland-cool`. The heading still reads **Cool**.

Bonsai trims transparent margins, centers the artwork and generates a thumbnail.

### Yes, really call it foo.py

`foo.py`, `bar.py` and `baz.py` are the three snippet names Bonsai looks for, in that order. Keep the names exactly as written. Readers see the code. Bonsai reads it as text and never runs it.

Say Cool is a small CSV reader. With `cool` imported, the three snippets could tell one story.

| File | What readers learn | Example contents |
|---|---|---|
| `foo.py` | Read a file | `rows = cool.read("scores.csv")` |
| `bar.py` | Pick a column | `names = [row["name"] for row in rows]` |
| `baz.py` | Find the top score | `best = max(int(row["score"]) for row in rows)` |

Those calls illustrate an imaginary package. Use your own API in the files. If you already have a great example in `quickstart.py`, copy its contents into `foo.py`.

### Start with a few posts

You can put the same three posts directly in `change.json` before publishing.

```json
[
  { "info": "Version 1.0 is here." },
  { "info": "Added a CSV reader." },
  { "warn": "Back up index.db before upgrading." }
]
```

Use one object per post. An array keeps the order clear and lets you repeat `info` as often as you like without a JSON editor quietly keeping only the last one.

## Work with posts

A post selector pairs a project name with a **one-based** position.

| Selector | Selects |
|---|---|
| `Cool:1` | The first post |
| `Cool:first` | Also the first post |
| `Cool:3` | The third post |
| `Cool:last` | The final post at the time you run the command |

Use `edit` to change the message and `become` to change its type. Once the upgrade takes care of the backup itself, you can do both.

```sh
bonsai post edit Cool:last "The upgrade now backs up index.db automatically."
bonsai post become Cool:last --info
```

Use `--warn` or `-w` for a warning and `--info` or `-i` for information. Wowpolis shows warnings in a mustard capsule.

> [!NOTE]
> Filtering keeps the original numbers. Deleting closes the gap. If you delete post 2, the old post 3 becomes post 2. Run `bonsai log Cool` again before making another numbered edit.

## Update a project

Changed the sprite or rewritten an example? Save the file and run

```sh
bonsai update Cool
```

Commands under `bonsai post` edit the published changelog. Your local `change.json` stays as you left it. If that file still contains the original entries, an ordinary update preserves the posts you made from the terminal.

When both copies have changed, Bonsai asks which one to keep. Without an interactive terminal, it stops so you can choose explicitly.

| Command | Changelog used for the update |
|---|---|
| `bonsai update Cool --keep` | The published posts |
| `bonsai update Cool --lack` | The entries in `change.json` |

Both commands update the other project files. **With `--lack`, an empty array (`[]`) clears every published post.**

Suppose you fixed a typo in `bar.py` and somebody just posted a warning. Keep their warning while you ship the fix.

```sh
bonsai update ./projects/Cool --keep
bonsai log warn Cool
```

See the difference? The update needs the folder. The log just needs the name. The same goes for names with spaces.

```sh
bonsai update "./projects/Cool Tools" --keep
bonsai post info "Cool Tools" "Added a faster reader."
bonsai post edit "Cool Tools:last" "CSV files now load twice as fast."
```

## Reference

| Command | What it does |
|---|---|
| `bonsai` | Open the interactive menu, including post search |
| `bonsai project Cool` | Publish a new folder |
| `bonsai update Cool` | Update an existing project from its folder |
| `bonsai delete Cool` | Remove the published project, its files and its posts |
| `bonsai log Cool` | Read all posts |
| `bonsai log info Cool` | Read information posts |
| `bonsai log warn Cool` | Read warnings |
| `bonsai post info Cool "Message"` | Append information |
| `bonsai post warn Cool "Message"` | Append a warning |
| `bonsai post edit Cool:3 "Message"` | Rewrite post 3 |
| `bonsai post become Cool:3 -w` | Turn post 3 into a warning |
| `bonsai post delete Cool:3` | Delete post 3 and renumber the remaining posts |
| `bonsai help` | Print the command guide |
| `bonsai version` | Show the installed version |

## Good to know

- In a color terminal, warnings appear in gold. Set `NO_COLOR=1` for plain output. Use `bonsai log warn Cool` to see just the warnings in any terminal.

- `project` and `update` take a folder path. The other project commands take the published name. Quote paths and names containing spaces.
- Each project can have up to 10,000 posts. Each message can contain up to 2,000 characters.
- Both delete commands ask for confirmation and default to **No**. For unattended use, append `--yes` or `-y` to skip the prompt. For example, `bonsai post delete Cool:2 -y` deletes post 2 immediately. Your local folder stays put.
- If someone changes a project while you are editing it, Bonsai stops the stale write. Read the log again before choosing a post. If a connection drops during a write, check the published result before repeating it.
- On Windows, `bonsai.cmd` runs the same command if PowerShell blocks the script launcher.
