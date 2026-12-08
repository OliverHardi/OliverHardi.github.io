# Adding content

The site is built by GitHub Pages with Jekyll. Push to `main` and it rebuilds automatically, usually within a minute.

## Add a project

1. Put the screenshots in a new folder, e.g. `images/my-project/` (PNG is fine).
2. Make web-sized copies (macOS):

   ```sh
   sh scripts/make-web-images.sh
   ```

   This writes JPEGs to `images/my-project/web/`. The site shows these and links to the PNG originals.
3. Create `_projects/my-project.md`:

   ```markdown
   ---
   title: My Project
   summary: One or two sentences shown on the homepage tile and at the top of the project page.
   stack: C++ · Vulkan
   year: 2026              # optional
   order: 1                # position on the homepage (1 = first)
   tile: large             # large (2×2), wide (2×1), tall (1×2) or small (1×1)
   demo: https://...       # optional "Live demo" button
   repo: https://...       # optional "Source" button
   cover: /images/my-project/web/shot0.jpg     # leave out for a text-only tile
   images:
     - /images/my-project/web/shot0.jpg
     - /images/my-project/web/shot1.jpg
   status: In progress      # optional: an accent label with a pulsing dot, on the tile and the page
   highlights:             # optional, text-only tiles: big numbers on the homepage tile (2 or 4 work best)
     - value: 100M
       label: parameters
   ---

   Longer description in Markdown: paragraphs, **bold**, lists, code blocks, links.
   ```

   The page appears at `/projects/my-project/`. Renumber `order` on the others if needed.

Layout tip: the homepage grid is 4 columns wide and fills gaps automatically. Tile sizes that add up to multiples of 4 cells (large = 4, wide = 2, small = 1) give the neatest result.

## Write a blog post

Create `_posts/YYYY-MM-DD-short-title.md`:

```markdown
---
title: How my spectral path tracer handles dispersion
description: Optional one-line summary shown in the list and under the title.
---

Post body in Markdown. Images: ![alt text](/images/blog/figure.jpg)
```

It shows on the homepage (latest 3), at `/writing/`, and in the RSS feed at `/writing/feed.xml`.
Files dated in the future are not published until that date.

## Edit skills, bio or contact

- Skills: `_data/skills.yml`
- Bio: the About section in `index.html`
- Name, tagline, GitHub username, email: `_config.yml`

## Change the intro animation

The animation behind the first screen of the homepage is set by `intro_effect` in `_config.yml`:

- `jellyfish`: procedural jellyfish drawn as ASCII characters (`assets/js/jellyfish.js`)
- `life`: Conway's Game of Life (`assets/js/life.js`)

To compare them without editing anything, add `?intro=life` or `?intro=jellyfish` to the homepage URL.
New animations can be added as their own file; `assets/js/intro.js` explains the format at the top.

## Preview locally (optional)

Needs a Homebrew Ruby, not the one built into macOS (`brew install ruby`). Put it first on your PATH by adding this line to `~/.zshrc`, then open a new terminal:

```sh
export PATH="/opt/homebrew/opt/ruby/bin:$PATH"
```

`which ruby` should now print `/opt/homebrew/opt/ruby/bin/ruby`. Then, in this folder:

```sh
bundle install
bundle exec jekyll serve
```

and open http://localhost:4000. It rebuilds when you save a file.

The Gemfile is only for this local preview. GitHub Pages ignores it and builds with its own Jekyll, which gives the same result for this site.
