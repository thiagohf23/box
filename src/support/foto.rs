use laravel::storage;

/// Reports a file that can't be deleted instead of failing, because callers have already finished their database write.
pub async fn discard(paths: impl IntoIterator<Item = String>) {
    for path in paths {
        if let Err(error) = storage::delete(&path).await {
            laravel::report(error);
        }
    }
}
