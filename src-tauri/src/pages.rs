use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

pub const PAGE_FILE: &str = "index.md";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageNode {
    pub path: String,
    pub title: String,
    pub children: Vec<PageNode>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageContent {
    pub path: String,
    pub title: String,
    pub markdown: String,
}

pub fn list_pages(root: &Path) -> Result<Vec<PageNode>, String> {
    let root = canonicalize_workspace(root)?;
    read_tree(&root, "")
}

pub fn read_page(root: &Path, relative: &str) -> Result<PageContent, String> {
    let dir = resolve_page(root, relative)?;
    let parts = split_relative(relative)?;
    let title = parts
        .last()
        .cloned()
        .ok_or_else(|| "Page has no path.".to_string())?;
    Ok(PageContent {
        path: parts.join("/"),
        title,
        markdown: read_index(&dir)?,
    })
}

pub fn write_page(root: &Path, relative: &str, markdown: &str) -> Result<(), String> {
    let dir = resolve_page(root, relative)?;
    write_index(&dir, markdown)
}

pub fn create_page(root: &Path, parent: Option<&str>, name: &str) -> Result<PageNode, String> {
    let name = validate_page_name(name)?;
    let mut parts = match parent.filter(|value| !value.trim().is_empty()) {
        Some(parent) => split_relative(parent)?,
        None => Vec::new(),
    };
    let parent_dir = if parts.is_empty() {
        canonicalize_workspace(root)?
    } else {
        resolve_page(root, &parts.join("/"))?
    };
    let dir = parent_dir.join(&name);
    if fs::symlink_metadata(&dir).is_ok() {
        return Err("A page with that name already exists.".to_string());
    }
    fs::create_dir(&dir).map_err(|error| format!("Could not create the page: {error}"))?;
    if let Err(error) = write_index(&dir, "") {
        let _ = fs::remove_dir(&dir);
        return Err(error);
    }
    parts.push(name.clone());
    Ok(PageNode {
        path: parts.join("/"),
        title: name,
        children: Vec::new(),
    })
}

pub fn rename_page(root: &Path, relative: &str, new_name: &str) -> Result<String, String> {
    let new_name = validate_page_name(new_name)?;
    let mut parts = split_relative(relative)?;
    if parts.last().map(String::as_str) == Some(new_name.as_str()) {
        return Ok(parts.join("/"));
    }
    let dir = resolve_page(root, relative)?;
    let parent = dir
        .parent()
        .ok_or_else(|| "Could not rename the page.".to_string())?;
    let destination = parent.join(&new_name);
    if fs::symlink_metadata(&destination).is_ok() {
        return Err("A page with that name already exists.".to_string());
    }
    fs::rename(&dir, &destination)
        .map_err(|error| format!("Could not rename the page: {error}"))?;
    parts.pop();
    parts.push(new_name);
    Ok(parts.join("/"))
}

pub fn delete_page(root: &Path, relative: &str) -> Result<(), String> {
    let root = canonicalize_workspace(root)?;
    let dir = resolve_page(&root, relative)?;
    if dir == root {
        return Err("The folio folder cannot be deleted.".to_string());
    }
    fs::remove_dir_all(&dir).map_err(|error| format!("Could not delete the page: {error}"))
}

pub fn canonicalize_workspace(root: &Path) -> Result<PathBuf, String> {
    let metadata = fs::symlink_metadata(root)
        .map_err(|_| "The folio folder was not found.".to_string())?;
    if metadata.file_type().is_symlink() {
        return Err("The folio folder cannot be a shortcut.".to_string());
    }
    if !metadata.is_dir() {
        return Err("The folio must be a folder.".to_string());
    }
    root.canonicalize()
        .map_err(|error| format!("Could not open the folio folder: {error}"))
}

pub fn path_to_string(path: &Path) -> Result<String, String> {
    path.to_str()
        .map(ToString::to_string)
        .ok_or_else(|| "The path is not valid UTF-8.".to_string())
}

fn resolve_page(root: &Path, relative: &str) -> Result<PathBuf, String> {
    let root = canonicalize_workspace(root)?;
    let parts = split_relative(relative)?;
    let mut current = root.clone();
    for part in &parts {
        let next = current.join(part);
        let metadata =
            fs::symlink_metadata(&next).map_err(|_| "Page not found.".to_string())?;
        if metadata.file_type().is_symlink() {
            return Err("Shortcuts are not pages.".to_string());
        }
        if !metadata.is_dir() {
            return Err("Page not found.".to_string());
        }
        current = next;
    }
    let canonical = current
        .canonicalize()
        .map_err(|error| format!("Could not open the page: {error}"))?;
    if !canonical.starts_with(&root) {
        return Err("Path is outside the folio.".to_string());
    }
    Ok(canonical)
}

fn split_relative(relative: &str) -> Result<Vec<String>, String> {
    if relative.is_empty() {
        return Err("Page has no path.".to_string());
    }
    let mut parts = Vec::new();
    for part in relative.split(['/', '\\']) {
        validate_segment(part)?;
        parts.push(part.to_string());
    }
    Ok(parts)
}

fn validate_page_name(name: &str) -> Result<String, String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("The page name cannot be empty.".to_string());
    }
    validate_segment(name)?;
    Ok(name.to_string())
}

fn validate_segment(name: &str) -> Result<(), String> {
    if name.is_empty() {
        return Err("The page name cannot be empty.".to_string());
    }
    if name.starts_with('.') {
        return Err("The page name cannot start with a dot.".to_string());
    }
    if name.contains('/')
        || name.contains('\\')
        || name.chars().any(|character| character.is_control())
    {
        return Err("The page name cannot contain slashes.".to_string());
    }
    Ok(())
}

fn read_tree(dir: &Path, prefix: &str) -> Result<Vec<PageNode>, String> {
    let mut nodes = Vec::new();
    let entries =
        fs::read_dir(dir).map_err(|error| format!("Could not read the pages: {error}"))?;
    for entry in entries {
        let entry = entry.map_err(|error| format!("Could not read the pages: {error}"))?;
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Could not read the pages: {error}"))?;
        if !file_type.is_dir() {
            continue;
        }
        let Some(name) = entry.file_name().to_str().map(str::to_string) else {
            continue;
        };
        if validate_segment(&name).is_err() {
            continue;
        }
        let path = entry.path();
        if !is_page_dir(&path) {
            continue;
        }
        let relative = if prefix.is_empty() {
            name.clone()
        } else {
            format!("{prefix}/{name}")
        };
        let children = read_tree(&path, &relative)?;
        nodes.push(PageNode {
            path: relative,
            title: name,
            children,
        });
    }
    nodes.sort_by(|left, right| {
        folded_sort_key(&left.title)
            .cmp(&folded_sort_key(&right.title))
            .then_with(|| left.title.cmp(&right.title))
    });
    Ok(nodes)
}

fn is_page_dir(dir: &Path) -> bool {
    fs::symlink_metadata(dir.join(PAGE_FILE))
        .map(|metadata| metadata.is_file())
        .unwrap_or(false)
}

fn read_index(dir: &Path) -> Result<String, String> {
    let index = dir.join(PAGE_FILE);
    match fs::symlink_metadata(&index) {
        Ok(metadata) if metadata.file_type().is_symlink() => {
            Err("The page file is a shortcut.".to_string())
        }
        Ok(metadata) if metadata.is_file() => fs::read_to_string(&index)
            .map_err(|error| format!("Could not read the page: {error}")),
        Ok(_) => Err("The page file is invalid.".to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
        Err(error) => Err(format!("Could not read the page: {error}")),
    }
}

fn write_index(dir: &Path, markdown: &str) -> Result<(), String> {
    let index = dir.join(PAGE_FILE);
    if let Ok(metadata) = fs::symlink_metadata(&index) {
        if !metadata.is_file() {
            return Err("The page file is a shortcut.".to_string());
        }
    }
    let temporary = dir.join(".index.md.tmp");
    {
        let mut file = File::create(&temporary)
            .map_err(|error| format!("Could not save the page: {error}"))?;
        file.write_all(markdown.as_bytes())
            .map_err(|error| format!("Could not save the page: {error}"))?;
        file.sync_all()
            .map_err(|error| format!("Could not save the page: {error}"))?;
    }
    fs::rename(&temporary, &index)
        .map_err(|error| format!("Could not save the page: {error}"))?;
    Ok(())
}

fn folded_sort_key(value: &str) -> String {
    value
        .chars()
        .flat_map(|character| character.to_lowercase())
        .map(|character| match character {
            'á' | 'à' | 'â' | 'ã' | 'ä' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'í' | 'ì' | 'î' | 'ï' => 'i',
            'ó' | 'ò' | 'ô' | 'õ' | 'ö' => 'o',
            'ú' | 'ù' | 'û' | 'ü' => 'u',
            'ç' => 'c',
            'ñ' => 'n',
            other => other,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    struct Scratch(PathBuf);

    impl Scratch {
        fn new() -> Self {
            static N: AtomicU64 = AtomicU64::new(0);
            let n = N.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!("folio-pages-{}-{n}", std::process::id()));
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn financas_page_is_a_folder_with_markdown_and_children() {
        let scratch = Scratch::new();
        let root = scratch.path();
        let finances = create_page(root, None, "Finanças").unwrap();
        write_page(root, &finances.path, "contas do mês\n").unwrap();
        let budget = create_page(root, Some(&finances.path), "Orçamento").unwrap();
        write_page(root, &budget.path, "- [ ] aluguel\n").unwrap();

        let page = read_page(root, "Finanças").unwrap();
        assert_eq!(page.title, "Finanças");
        assert_eq!(page.markdown, "contas do mês\n");
        assert_eq!(
            fs::read_to_string(root.join("Finanças").join("index.md")).unwrap(),
            "contas do mês\n"
        );
        assert_eq!(
            fs::read_to_string(root.join("Finanças").join("Orçamento").join("index.md")).unwrap(),
            "- [ ] aluguel\n"
        );
        assert!(!root.join("Finanças").join(".index.md.tmp").exists());

        let tree = list_pages(root).unwrap();
        assert_eq!(tree.len(), 1);
        assert_eq!(tree[0].title, "Finanças");
        assert_eq!(tree[0].children.len(), 1);
        assert_eq!(tree[0].children[0].path, "Finanças/Orçamento");

        let renamed = rename_page(root, &budget.path, "Notas").unwrap();
        assert_eq!(renamed, "Finanças/Notas");
        assert_eq!(
            read_page(root, &renamed).unwrap().markdown,
            "- [ ] aluguel\n"
        );

        delete_page(root, "Finanças").unwrap();
        assert!(list_pages(root).unwrap().is_empty());
        assert!(!root.join("Finanças").exists());
    }

    #[test]
    fn sorts_titles_in_portuguese_without_case() {
        let scratch = Scratch::new();
        let root = scratch.path();
        create_page(root, None, "banana").unwrap();
        create_page(root, None, "Finanças").unwrap();
        create_page(root, None, "Água").unwrap();
        let titles: Vec<_> = list_pages(root)
            .unwrap()
            .into_iter()
            .map(|page| page.title)
            .collect();
        assert_eq!(titles, vec!["Água", "banana", "Finanças"]);
    }

    #[test]
    fn rejects_invalid_names_and_paths_outside_the_workspace() {
        let scratch = Scratch::new();
        let outside = Scratch::new();
        let secret = outside.path().join("secret.md");
        fs::write(&secret, "segredo").unwrap();
        let root = scratch.path();

        assert!(create_page(root, Some(".."), "X").is_err());
        assert!(create_page(root, None, "../X").is_err());
        assert!(create_page(root, None, ".oculto").is_err());
        assert!(create_page(root, None, " ").is_err());
        assert!(create_page(root, None, "a/b").is_err());
        assert!(read_page(root, "../secret.md").is_err());
        assert!(write_page(root, "..", "pwn").is_err());

        let created = create_page(root, None, "Finanças").unwrap();
        assert!(write_page(root, &format!("{}/../../secret.md", created.path), "pwn").is_err());
        assert_eq!(fs::read_to_string(&secret).unwrap(), "segredo");
        assert!(create_page(root, None, "Finanças").is_err());
    }

    #[test]
    fn ignores_hidden_dirs_loose_files_and_folders_without_index() {
        let scratch = Scratch::new();
        let root = scratch.path();
        fs::create_dir(root.join(".oculto")).unwrap();
        fs::write(root.join(".oculto").join("index.md"), "x").unwrap();
        fs::create_dir(root.join("sem-pagina")).unwrap();
        fs::write(root.join("nota.md"), "solta").unwrap();
        create_page(root, None, "Finanças").unwrap();
        let tree = list_pages(root).unwrap();
        assert_eq!(tree.len(), 1);
        assert_eq!(tree[0].title, "Finanças");
    }

    #[test]
    fn rename_to_the_same_name_keeps_the_page() {
        let scratch = Scratch::new();
        let root = scratch.path();
        let page = create_page(root, None, "Notas").unwrap();
        let renamed = rename_page(root, &page.path, "Notas").unwrap();
        assert_eq!(renamed, "Notas");
        assert!(read_page(root, "Notas").is_ok());
    }

    #[cfg(unix)]
    #[test]
    fn does_not_follow_symlinks() {
        use std::os::unix::fs::symlink;

        let scratch = Scratch::new();
        let outside = Scratch::new();
        let root = scratch.path();
        let real = create_page(root, None, "Real").unwrap();
        write_page(root, &real.path, "ok").unwrap();
        symlink(root.join("Real"), root.join("Atalho")).unwrap();

        let outside_page = outside.path().join("Fora");
        fs::create_dir(&outside_page).unwrap();
        let secret = outside_page.join("index.md");
        fs::write(&secret, "segredo").unwrap();
        symlink(&outside_page, root.join("Fora")).unwrap();

        let linked_index = root.join("Real").join("index.md");
        fs::remove_file(&linked_index).unwrap();
        let outside_file = outside.path().join("secret.md");
        fs::write(&outside_file, "original").unwrap();
        symlink(&outside_file, &linked_index).unwrap();

        let tree = list_pages(root).unwrap();
        assert!(tree.is_empty());
        assert!(read_page(root, "Atalho").is_err());
        assert!(read_page(root, "Fora").is_err());
        assert!(write_page(root, "Real", "pwned").is_err());
        assert_eq!(fs::read_to_string(&outside_file).unwrap(), "original");
        assert_eq!(fs::read_to_string(&secret).unwrap(), "segredo");
    }
}
