use laravel::inertia;
use serde::Serialize;

#[derive(Serialize)]
pub struct UndoAction {
    pub label: String,
    pub url: String,
}

#[derive(Serialize)]
pub struct Toast {
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub undo: Option<UndoAction>,
}

pub fn flash(message: impl Into<String>) -> laravel::Result<()> {
    inertia::flash(
        "toast",
        Toast {
            message: message.into(),
            undo: None,
        },
    )
}

pub fn flash_with_undo(
    message: impl Into<String>,
    label: impl Into<String>,
    url: impl Into<String>,
) -> laravel::Result<()> {
    inertia::flash(
        "toast",
        Toast {
            message: message.into(),
            undo: Some(UndoAction {
                label: label.into(),
                url: url.into(),
            }),
        },
    )
}
