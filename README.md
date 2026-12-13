# Bonsai 1.1

**A folder for the project. A number for the post. A perfectly good reason to count from one.**

Bonsai publishes Wowland projects on Wowpolis. Give it a folder and it takes care of the sprite, description, links, Python examples and changelog. If all you forgot was a period in the third post, you can fix the third post.

Building another site? You can use Bonsai there too. Your site needs the same Supabase functions and a way to display the published projects. The Wowpolis source includes the database setup.

[Get started](#get-started) · [The project folder](#the-project-folder) · [The three snippets](#the-three-snippets) · [A first release](#a-first-release) · [Work with posts](#work-with-posts) · [Update a project](#update-a-project) · [Delete carefully](#delete-carefully) · [Troubleshooting](#troubleshooting)

## Get started

Use Node.js 24.15 or a newer 24.x release. In the Bonsai folder, run each command once.

```sh
npm ci
```

```sh
npm link
```

Keep the folder around. The link points to it. If you linked a previous copy, run `npm link` from this one to switch over.

```sh
bonsai version
```

You should see `1.1.0`. Use `-v` or `--version` for the same answer.

```sh
bonsai help
```

Help also answers to `-h` and `--help`. Both help and version work offline.

```sh
bonsai
```

That opens the menu. Move with the arrow keys, press Enter to choose and use Ctrl+C to quit. On Windows, try `bonsai.cmd` if PowerShell blocks the script launcher.

### Connect Supabase

In the Supabase project your site uses, enable the Data API and include `public` in **Exposed schemas**. Leave the `wowpolis` tables in their own unexposed schema. In the SQL Editor, run the complete `Wowpolis/supabase/setup.sql` from the website archive. This installs the functions and asks the API to refresh its schema cache.

Set two strings in the terminal where you run Bonsai.

| Name | Value |
|---|---|
| `URL` | Your project origin, such as `https://your-project.supabase.co`. Leave off `/rest/v1`. |
| `KEY` | A secret key from that project, starting with `sb_secret_`. |

Use a dedicated shell. These short names may mean something else to other tools. Keep the secret out of the website, project files and command history. The site uses its own publishable key.

In Bash, replace the example origin with yours. Paste the secret at the hidden prompt and press Enter.

```bash
export URL="https://your-project.supabase.co"
```

```bash
read -rs -p "Supabase secret key: " KEY
printf '\n'
export KEY
```

Already set both? Go straight to the connection check.

```sh
bonsai doctor
```

This checks the same project lookup that starts a publish. It works on an empty database once setup is complete. It never writes a project or tests a write.

## The project folder

Our example folder is called `Loramipsum`. That becomes the project name. Here’s the whole packing list.

| File | What goes in it |
|---|---|
| `sprite.png` | A still PNG, ideally 864 × 1156 pixels, with transparent margins |
| `change.json` | Your starting posts. Use `[]` for a clean slate. |
| `resume.txt` | The description beside the sprite |
| `github.txt` | One repository URL, such as `https://github.com/Wowpolis/Loramipsum` |
| `pindex.txt` | One package URL, such as `https://pypi.org/project/loramipsum/` |
| `foo.py` | The first snippet |
| `bar.py` | The second snippet |
| `baz.py` | The third snippet |

Save text as UTF-8. Bonsai centers the artwork and makes the thumbnail. The PyPI link supplies the package name in the installation command.

## The three snippets

Yes, really call them **foo.py**, **bar.py** and **baz.py**. Those are the filenames Bonsai opens, in that order. Readers see the code. Bonsai treats it as text and never runs it.

Suppose Loramipsum generates placeholder copy. Here are three little examples for our imaginary package.

**foo.py** gives you a sentence.

```python
from loramipsum import sentence

print(sentence())
```

**bar.py** fills a paragraph.

```python
from loramipsum import paragraph

print(paragraph(sentences=3))
```

**baz.py** saves the copy for later.

```python
from pathlib import Path
from loramipsum import paragraph

Path("draft.txt").write_text(paragraph(), encoding="utf-8")
```

## A first release

Start with `[]` in `change.json`. From the directory containing the folder, run these in order.

```sh
bonsai project Loramipsum
```

```sh
bonsai post info Loramipsum "Version 1.0 is here."
```

```sh
bonsai post info Loramipsum "Added paragraph lengths."
```

```sh
bonsai post warn Loramipsum "Save your draft before upgrading."
```

```sh
bonsai log Loramipsum --warn
```

You get one line.

```text
#3 "Save your draft before upgrading."
```

Where did the first two posts go? Nowhere. You asked for warnings. The number belongs to the post in the full changelog.

### Start with posts in the folder

Prefer to write everything before publishing? Put this in `change.json` instead of starting with `[]` and adding the same posts twice.

```json
[
  { "info": "Version 1.0 is here." },
  { "info": "Added paragraph lengths." },
  { "warn": "Save your draft before upgrading." }
]
```

## Work with posts

In 1.1 the filter comes **after** the project. Use `--warn` or `-w` for warnings, `--info` or `-i` for information. Leave it off to see everything.

```sh
bonsai log Loramipsum
```

```sh
bonsai log Loramipsum -i
```

```sh
bonsai log Loramipsum -w
```

Use a number, `first` or `last` to pick a post. The menu also lets you search by message. Each project can have up to 10,000 posts of up to 2,000 characters each.

Fix the wording of post 3. It stays a warning.

```sh
bonsai post edit Loramipsum:3 "Save draft.txt before upgrading."
```

Once the upgrade saves drafts for you, change the text and turn the warning into information.

```sh
bonsai post edit Loramipsum:last "The upgrade now saves your draft."
```

```sh
bonsai post become Loramipsum:last --info
```

Each command resolves `last` when it runs. If someone else is posting too, check the log and use the number you mean.

## Update a project

Changed the sprite or rewritten a snippet? Save the file and run the update.

```sh
bonsai update Loramipsum
```

Post commands change the published log. Your local `change.json` stays as you left it. If you leave that file alone, an ordinary update keeps your published edits. If only the file changed, Bonsai imports it. If both changed, the menu asks you to choose and an unattended update stops.

**Keep the published posts** while updating the other files.

```sh
bonsai update Loramipsum --keep
```

**Replace the posts** with the contents of `change.json`. With `--lack`, an empty array clears the entire published log.

```sh
bonsai update Loramipsum --lack
```

Publishing and updating take a folder path. The other project commands take the published name. Quote paths and names that contain spaces.

```sh
bonsai update "./My Projects/Loramipsum" --keep
```

```sh
bonsai log Loramipsum
```

## Delete carefully

Remove just the first post, or remove the published project with all its posts and files. Either way, your local folder stays put.

```sh
bonsai post delete Loramipsum:first
```

```sh
bonsai delete Loramipsum
```

Both ask first and default to **No**. For unattended use, `--yes` or `-y` skips that prompt. Deleting a post closes the gap. Read the log again before choosing another number.

## Troubleshooting

| What you see | What to check |
|---|---|
| `PGRST202` | The API couldn’t match the named function. Run the full website setup in the same project as `URL`. Check its function names and arguments if you maintain your own SQL. |
| `PGRST106` | Check that the Data API exposes `public`. |
| HTTP 404 without a database code | Check the project origin, Data API switch and route. A 404 alone doesn’t identify a missing function. |
| HTTP 401 or 403 | Check the secret key belongs to that project and the setup finished granting permissions. |
| A write timed out or the project changed | Check the published result before repeating the command. |

If the functions are installed but the API still can’t find them, run this in the Supabase SQL Editor.

```sql
NOTIFY pgrst, 'reload schema';
```

Then run `bonsai doctor` again. If a later command fails, keep the function name, HTTP status and error code handy. Leave the key out.
