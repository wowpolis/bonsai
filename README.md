# Bonsai

**A folder for the project. A number for the post. A perfectly good reason to count from one.**

Bonsai is a small Node.js CLI for publishing Wowland projects on Wowpolis. Give it a folder and it takes care of the sprite, description, links, Python examples and changelog. If all you forgot was a period in the third post, you can fix the third post.

[Get started](#get-started) · [A quick example](#a-quick-example) · [The project folder](#the-project-folder) · [Work with posts](#work-with-posts) · [Update a project](#update-a-project) · [Reference](#reference) · [Good to know](#good-to-know)

## Get started

Use Node.js 24.15 or a newer 24.x release. Install the dependencies with `npm ci` and run `npm link` once from the directory containing Bonsai's `package.json`. Keep that directory around. The link points to it.

Run `bonsai` on its own for the interactive menu. Use the arrow keys to move, Enter to select and Ctrl+C to quit. If you already know what you want, give Bonsai the command directly.

```sh
bonsai help
bonsai about
```

These work offline. To publish, use the same Supabase project as Wowpolis, with the Wowpolis database setup already applied.

| Environment variable | Value |
|---|---|
| `SUPABASE_URL` | Your project URL, such as `https://your-project.supabase.co` |
| `SUPABASE_SECRET_KEY` | A Supabase secret key for Bonsai, or a legacy `service_role` key |

> [!IMPORTANT]
> Keep the secret key in your terminal environment. Leave it out of project files, command arguments and the website. Wowpolis has its own publishable key.

## A quick example

Suppose you have a folder called `CoolLib` with the eight files below and an empty changelog. From the directory containing it, run

```sh
bonsai project CoolLib
bonsai post info CoolLib "Version 1.0 is here."
bonsai post info CoolLib "Added a CSV reader."
bonsai post warn CoolLib "Back up your index before upgrading."
bonsai log warn CoolLib
```

You get one line.

```text
#3 "Back up your index before upgrading."
```

Where did the first two posts go? Nowhere. You asked for warnings. The number belongs to the post in the full changelog, so you can edit it directly.

```sh
bonsai post edit CoolLib:3 "Back up index.db before upgrading."
bonsai log CoolLib
```

```text
#1 "Version 1.0 is here."
#2 "Added a CSV reader."
#3 "Back up index.db before upgrading."
```

The third post is still a warning. Only the wording changed.

## The project folder

The folder name becomes the project name on Wowpolis. For `CoolLib`, these are the files Bonsai reads.

| File | What goes in it |
|---|---|
| `sprite.png` | A still PNG, ideally 864 × 1156 pixels, with transparent margins |
| `resume.txt` | The description displayed beside the sprite |
| `github.txt` | A repository URL, for example `https://github.com/Wowpolis/CoolLib` |
| `pindex.txt` | A package URL, for example `https://pypi.org/project/wowland-coollib/` |
| `foo.py` | The first Python example |
| `bar.py` | The second Python example |
| `baz.py` | The third Python example |
| `change.json` | The initial changelog. Use `[]` to start empty. |

Save text files as UTF-8. Put one URL in each link file. The PyPI example above gives Wowpolis the installation command `pip install wowland-coollib`. The heading still reads **CoolLib**.

Bonsai trims transparent margins, centers the artwork and generates a thumbnail. It reads the Python files as text. Your examples appear in order on Wowpolis, and the filenames stay behind the scenes.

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
| `CoolLib:1` | The first post |
| `CoolLib:first` | Also the first post |
| `CoolLib:3` | The third post |
| `CoolLib:last` | The final post at the time you run the command |

Use `edit` to change the message and `become` to change its type. Once the upgrade takes care of the backup itself, you can do both.

```sh
bonsai post edit CoolLib:last "The upgrade now backs up index.db automatically."
bonsai post become CoolLib:last --info
```

Use `--warn` or `-w` for a warning and `--info` or `-i` for information. Warnings appear in gold in a color terminal and in a mustard capsule on Wowpolis.

> [!NOTE]
> Filtering keeps the original numbers. Deleting closes the gap. If you delete post 2, the old post 3 becomes post 2. Run `bonsai log CoolLib` again before making another numbered edit.

## Update a project

Changed the sprite or rewritten an example? Save the file and run

```sh
bonsai update CoolLib
```

Commands under `bonsai post` edit the published changelog. Your local `change.json` stays as you left it. If that file still contains the original entries, an ordinary update preserves the posts you made from the terminal.

When both copies have changed, Bonsai asks which one to keep. You can also choose explicitly.

| Command | Changelog used for the update |
|---|---|
| `bonsai update CoolLib --keep-log` | The published posts |
| `bonsai update CoolLib --replace-log` | The entries in `change.json` |

Both commands update the other project files. Replacing the log with `[]` clears every published post.

## Reference

| Command | What it does |
|---|---|
| `bonsai` | Open the interactive menu, including post search |
| `bonsai project CoolLib` | Publish a new folder |
| `bonsai update CoolLib` | Update an existing project from its folder |
| `bonsai delete CoolLib` | Remove the published project, its files and its posts |
| `bonsai log CoolLib` | Read all posts |
| `bonsai log info CoolLib` | Read information posts |
| `bonsai log warn CoolLib` | Read warnings |
| `bonsai post info CoolLib "Message"` | Append information |
| `bonsai post warn CoolLib "Message"` | Append a warning |
| `bonsai post edit CoolLib:3 "Message"` | Rewrite post 3 |
| `bonsai post become CoolLib:3 -w` | Turn post 3 into a warning |
| `bonsai post delete CoolLib:3` | Delete post 3 and renumber the remaining posts |
| `bonsai help` | Print the command guide |
| `bonsai about` | Show the installed version |

## Good to know

- `project` and `update` take a folder path. The other project commands take the published name. Quote paths and names containing spaces.
- Each project can have up to 10,000 posts. Each message can contain up to 2,000 characters.
- Both delete commands ask for confirmation and default to **No**. For unattended use, append `--yes` to skip the prompt. Your local folder stays put.
- If someone changes a project while you are editing it, Bonsai stops the stale write. Read the log again before choosing a post. If a connection drops during a write, check the published result before repeating it.
- On Windows, `bonsai.cmd` runs the same command if PowerShell blocks the script launcher.

**We build stuff.**
