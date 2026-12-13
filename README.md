# Bonsai

**A folder for the project. A number for the post. A perfectly good reason to count from one.**

Bonsai is a small Node.js CLI for publishing Wowland projects on Wowpolis. Give it a folder and it takes care of the sprite, description, links, Python examples and changelog. If all you forgot was a period in the third post, you can fix the third post.

We built Bonsai for Wowpolis. You can use it with another site, too. Your site needs a way to display the projects and three Supabase functions (`bonsai_read`, `bonsai_publish` and `bonsai_post`). The Wowpolis source includes all three in `supabase/setup.sql`.

[Get started](#get-started) · [A quick example](#a-quick-example) · [The project folder](#the-project-folder) · [Work with posts](#work-with-posts) · [Update a project](#update-a-project) · [Reference](#reference) · [Good to know](#good-to-know)

## Get started

In the Bonsai folder, run each command once. Keep the folder around. The link points to it.

```sh
npm ci
```

```sh
npm link
```

Set two environment variables in your terminal. `URL` is your Supabase project URL. `KEY` is its secret key (`sb_secret_…`).

> [!IMPORTANT]
> Other tools may use those names too. Give Bonsai its own terminal and keep the key out of your files.

Check your setup in one go.

```sh
bonsai welcome
```

## A quick example

Suppose you have a folder called `Cool` with [these eight files](#the-project-folder) and `[]` in `change.json`. From the directory containing `Cool`, run these in order.

```sh
bonsai project Cool
```

```sh
bonsai post info Cool "Lorem ipsum dolor sit amet."
```

```sh
bonsai post info Cool "Consectetur adipiscing elit."
```

```sh
bonsai post warn Cool "Sed do eiusmod tempor"
```

```sh
bonsai log Cool -w
```

You get one line.

```text
#3 "Sed do eiusmod tempor"
```

Where did the first two posts go? Nowhere. You asked for warnings. The number belongs to the post in the full changelog.

And there’s that missing period.

```sh
bonsai post edit Cool:3 "Sed do eiusmod tempor."
```

```sh
bonsai log Cool
```

```text
#1 "Lorem ipsum dolor sit amet."
#2 "Consectetur adipiscing elit."
#3 "Sed do eiusmod tempor."
```

The third post is still a warning. Only the wording changed.

## The project folder

The folder name becomes the project name. Here’s what goes inside `Cool`.

| File | What goes in it |
|---|---|
| `sprite.png` | A still PNG, ideally 864 × 1156 pixels, with transparent margins |
| `resume.txt` | The description beside the sprite |
| `github.txt` | `https://github.com/cool/library` |
| `pindex.txt` | `https://pypi.org/project/cool-library/` |
| `foo.py` | The first Python example |
| `bar.py` | The second Python example |
| `baz.py` | The third Python example |
| `change.json` | The starting changelog. Use `[]` to start empty. |

Save text as UTF-8. Each link gets a file to itself. The folder gives you the heading **Cool**. The PyPI link gives you `pip install cool-library`.

Bonsai trims the transparent margins, centers the artwork and makes a thumbnail.

### Yes, really call it foo.py

`foo.py`, `bar.py` and `baz.py` are the exact filenames Bonsai looks for, in that order. All three are required.

| File | Example contents |
|---|---|
| `foo.py` | `print("Hello World")` |
| `bar.py` | `print(37 + 42)` |
| `baz.py` | `print(Apple)` |

Already have `print(Apple)` in `apple.py`? Rename the file to `baz.py` to put it third. For first or second, use `foo.py` or `bar.py`. Leave it as `apple.py` and Bonsai won’t pick it up.

Bonsai reads the snippets as text and never runs them. What `Apple` means is between you and Python.

### Start with a few posts

Pick one of these for `change.json`.

**Nothing to announce yet?** An empty array starts you off with no posts. Your first one will be #1.

```json
[]
```

**Just the one?**

```json
[
  { "info": "Lorem ipsum dolor sit amet." }
]
```

**A word of warning?**

```json
[
  { "warn": "Duis aute irure dolor in reprehenderit." }
]
```

**Prefer to write all three before publishing?** This gives you the same log as the quick example, period included. You can skip the post commands.

```json
[
  { "info": "Lorem ipsum dolor sit amet." },
  { "info": "Consectetur adipiscing elit." },
  { "warn": "Sed do eiusmod tempor." }
]
```

Use one object per post. The array keeps them in order and lets you use `info` or `warn` as often as you like.

## Work with posts

Put the project name on the left and the post you want on the right.

| Selector | Selects |
|---|---|
| `Cool:1` | The first post |
| `Cool:first` | Also the first post |
| `Cool:3` | The third post |
| `Cool:last` | The last post when the command runs |

Use `edit` to change what a post says and `become` to change what kind of post it is.

```sh
bonsai post edit Cool:last "Ut enim ad minim veniam."
```

```sh
bonsai post become Cool:last --info
```

Use `--info` or `-i` for information and `--warn` or `-w` for warnings. The same flags filter the log.

```sh
bonsai log Cool -i
```

### What happens to the numbers?

Here’s the log **before** we delete the middle post.

```text
#1 "Lorem ipsum dolor sit amet."
#2 "Consectetur adipiscing elit."
#3 "Ut enim ad minim veniam."
```

```sh
bonsai post delete Cool:2
```

Say yes, then take another look.

```sh
bonsai log Cool
```

Here’s the log **after**.

```text
#1 "Lorem ipsum dolor sit amet."
#2 "Ut enim ad minim veniam."
```

> [!NOTE]
> Filtering keeps the numbers. Deleting closes the gap. Check the log before your next numbered edit.

## Update a project

Changed the sprite or rewritten an example? Save the file and update the project.

```sh
bonsai update Cool
```

`bonsai post` changes the published log. Your local `change.json` stays as you left it. Leave that file alone and a regular update keeps your published edits. Change only the file and Bonsai imports it.

If both changed, Bonsai asks which copy to keep. Without an interactive terminal, it stops. Run the update again with `--keep` or `--lack`.

Suppose `Cool` lives in `./projects` and someone just posted a warning. **Keep the published posts** while you ship your fix to `bar.py`.

```sh
bonsai update ./projects/Cool --keep
```

```sh
bonsai log Cool --warn
```

Want the log from the folder instead? **Replace the published posts** with the ones in `change.json`.

```sh
bonsai update ./projects/Cool --lack
```

> [!WARNING]
> With `--lack`, an empty array (`[]`) clears every published post.

### A name with spaces

The update needs the folder. The post just needs the name. For a project called **Egg Bacon**, quote the whole path, name or selector.

```sh
bonsai update "./projects/Egg Bacon" --keep
```

```sh
bonsai post info "Egg Bacon" "Duis aute irure dolor."
```

```sh
bonsai post edit "Egg Bacon:last" "Excepteur sint occaecat cupidatat non proident."
```

## Reference

| Command | What it does |
|---|---|
| `bonsai` | Open the menu, including post search |
| `bonsai welcome` | Check your setup without publishing anything |
| `bonsai project Cool` | Publish a new folder |
| `bonsai update Cool` | Update a project from its folder |
| `bonsai update Cool --keep` | Update the files and keep the published posts |
| `bonsai update Cool --lack` | Update the files and replace the posts from `change.json` |
| `bonsai delete Cool` | Remove the published project, its files and its posts |
| `bonsai log Cool` | Read all posts |
| `bonsai log Cool --info` or `bonsai log Cool -i` | Read information posts |
| `bonsai log Cool --warn` or `bonsai log Cool -w` | Read warnings |
| `bonsai post info Cool "Lorem ipsum."` | Add information |
| `bonsai post warn Cool "Dolor sit amet."` | Add a warning |
| `bonsai post edit Cool:3 "Sed do eiusmod tempor."` | Rewrite post 3 |
| `bonsai post become Cool:3 -w` | Turn post 3 into a warning |
| `bonsai post delete Cool:3` | Delete post 3 and close the gap |
| `bonsai doctor` | Check the Supabase connection |
| `bonsai help`, `bonsai -h`, `bonsai --help` | Show the command guide |
| `bonsai version`, `bonsai -v`, `bonsai --version` | Show the installed version |

## Good to know

- `project` and `update` take a folder path. Other project commands take the published name.
- Each project can have up to 10,000 posts of up to 2,000 characters each.
- Both delete commands ask first and default to **No**. Add `--yes` or `-y` to skip the prompt. Your local folder stays put.
- If someone changes a project while you’re editing it, Bonsai stops the write. Read the log again before choosing a post. If the connection drops during a write, check the published result before trying again.
