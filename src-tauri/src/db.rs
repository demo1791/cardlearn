use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{Manager, State};

pub struct AppDb(pub Mutex<Connection>);

#[derive(Serialize, Deserialize, Clone)]
pub struct Card {
    pub id: String,
    pub question: String,
    pub answer: String,
    pub category: String,
    pub mastered: bool,
}

#[derive(Serialize)]
pub struct StateData {
    pub cards: Vec<Card>,
    pub categories: Vec<String>,
    pub groups_completed: i64,
    pub review_streak: i64,
}

pub fn init(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&dir)?;
    let conn = Connection::open(dir.join("cardlearn.db"))?;
    create_tables(&conn)?;
    seed_if_empty(&conn)?;
    app.manage(AppDb(Mutex::new(conn)));
    Ok(())
}

fn create_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS categories (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS cards (
            id TEXT PRIMARY KEY,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            category_id TEXT,
            mastered INTEGER NOT NULL DEFAULT 0,
            created_at TEXT,
            updated_at TEXT
        );
        CREATE TABLE IF NOT EXISTS review_logs (
            id TEXT PRIMARY KEY,
            card_id TEXT NOT NULL,
            result TEXT NOT NULL,
            reviewed_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );",
    )
}

fn now_iso() -> String {
    chrono::Utc::now().to_rfc3339()
}

fn today_str() -> String {
    chrono::Utc::now()
        .date_naive()
        .format("%Y-%m-%d")
        .to_string()
}

fn yesterday_str() -> String {
    (chrono::Utc::now().date_naive() - chrono::Duration::days(1))
        .format("%Y-%m-%d")
        .to_string()
}

fn gen_id(prefix: &str) -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let ns = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    format!("{}{}", prefix, ns)
}

fn get_or_create_category(conn: &Connection, name: &str) -> rusqlite::Result<String> {
    let name = name.trim();
    let name = if name.is_empty() { "未分类" } else { name };
    if let Ok(id) = conn.query_row(
        "SELECT id FROM categories WHERE name = ?1",
        params![name],
        |r| r.get::<_, String>(0),
    ) {
        return Ok(id);
    }
    let id = gen_id("g");
    conn.execute(
        "INSERT OR IGNORE INTO categories (id, name, sort_order) VALUES (?1, ?2, 0)",
        params![id, name],
    )?;
    conn.query_row(
        "SELECT id FROM categories WHERE name = ?1",
        params![name],
        |r| r.get(0),
    )
}

fn seed_if_empty(conn: &Connection) -> rusqlite::Result<()> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM cards", [], |r| r.get(0))?;
    if count > 0 {
        return Ok(());
    }
    let samples = [
        ("什么是数据库的“外键”？", "外键是表中的一个字段，指向另一张表的主键，用来建立表之间的关系并保证引用完整性。", "数据库"),
        ("HTTP 与 HTTPS 的主要区别是什么？", "HTTPS 在 HTTP 基础上加了 TLS/SSL 加密，传输中的内容被加密，可防止窃听与篡改。", "网络"),
        ("什么是“索引”？", "索引是数据库为加速查询而维护的一种数据结构，类似书的目录，能加快查找，但会增加写入开销。", "数据库"),
        ("解释“闭包”（closure）。", "闭包是函数连同它捕获的外部变量的组合，让内层函数能访问外层函数的局部变量，即使外层函数已返回。", "编程"),
        ("什么是“事务”（transaction）？", "事务是一组要么全部成功、要么全部回滚的操作，用于保证数据一致性，具有 ACID 特性。", "数据库"),
        ("进程与线程的区别是什么？", "进程是资源分配的基本单位，线程是 CPU 调度的基本单位；同一进程内的线程共享内存，进程之间相互隔离。", "操作系统"),
    ];
    for (i, (q, a, cat)) in samples.iter().enumerate() {
        let cat_id = get_or_create_category(conn, cat)?;
        let now = now_iso();
        conn.execute(
            "INSERT INTO cards (id, question, answer, category_id, mastered, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, 0, ?5, ?5)",
            params![format!("seed{}", i + 1), q, a, cat_id, now],
        )?;
    }
    Ok(())
}

fn row_to_card(row: &rusqlite::Row) -> rusqlite::Result<Card> {
    let mastered: i64 = row.get(3)?;
    Ok(Card {
        id: row.get(0)?,
        question: row.get(1)?,
        answer: row.get(2)?,
        mastered: mastered != 0,
        category: row.get(4)?,
    })
}

pub fn load_all_cards(conn: &Connection) -> rusqlite::Result<Vec<Card>> {
    let mut stmt = conn.prepare(
        "SELECT c.id, c.question, c.answer, c.mastered, COALESCE(g.name, '未分类')
         FROM cards c LEFT JOIN categories g ON c.category_id = g.id
         ORDER BY c.rowid",
    )?;
    stmt.query_map([], row_to_card)?.collect()
}

#[tauri::command(rename_all = "snake_case")]
pub fn load_state(db: State<AppDb>) -> Result<StateData, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let cards = load_all_cards(&conn).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare("SELECT name FROM categories ORDER BY sort_order, name")
        .map_err(|e| e.to_string())?;
    let categories = stmt
        .query_map([], |r| r.get::<_, String>(0))
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    let groups_completed: i64 = conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'groups_completed'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);

    let last_review: Option<String> = conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'last_review_date'",
            [],
            |r| r.get(0),
        )
        .ok();
    let stored_streak: i64 = conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'review_streak'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let today = today_str();
    let yesterday = yesterday_str();
    let review_streak = match last_review.as_deref() {
        Some(d) if d == today.as_str() => stored_streak,
        Some(d) if d == yesterday.as_str() => stored_streak,
        _ => 0,
    };

    Ok(StateData {
        cards,
        categories,
        groups_completed,
        review_streak,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn save_card(db: State<AppDb>, card: Card) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let cat_id = get_or_create_category(&conn, &card.category).map_err(|e| e.to_string())?;
    let now = now_iso();
    let mastered = if card.mastered { 1 } else { 0 };
    conn.execute(
        "INSERT INTO cards (id, question, answer, category_id, mastered, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
         ON CONFLICT(id) DO UPDATE SET
           question = excluded.question,
           answer = excluded.answer,
           category_id = excluded.category_id,
           mastered = excluded.mastered,
           updated_at = excluded.updated_at",
        params![card.id, card.question, card.answer, cat_id, mastered, now],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_card(db: State<AppDb>, id: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM review_logs WHERE card_id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM cards WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn log_review(db: State<AppDb>, card_id: String, result: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mastered = if result == "mastered" { 1 } else { 0 };
    let now = now_iso();
    conn.execute(
        "INSERT INTO review_logs (id, card_id, result, reviewed_at) VALUES (?1, ?2, ?3, ?4)",
        params![gen_id("r"), card_id, result, now],
    )
    .map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE cards SET mastered = ?1, updated_at = ?2 WHERE id = ?3",
        params![mastered, now, card_id],
    )
    .map_err(|e| e.to_string())?;

    // 更新连续复习天数
    let last_review: Option<String> = conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'last_review_date'",
            [],
            |r| r.get(0),
        )
        .ok();
    let stored_streak: i64 = conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'review_streak'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let today = today_str();
    let yesterday = yesterday_str();
    let new_streak = match last_review.as_deref() {
        Some(d) if d == today.as_str() => stored_streak,
        Some(d) if d == yesterday.as_str() => stored_streak + 1,
        _ => 1,
    };
    conn.execute(
        "INSERT INTO meta (key, value) VALUES ('last_review_date', ?1)
         ON CONFLICT(key) DO UPDATE SET value = ?1",
        params![today],
    )
    .map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO meta (key, value) VALUES ('review_streak', ?1)
         ON CONFLICT(key) DO UPDATE SET value = ?1",
        params![new_streak],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn save_category(db: State<AppDb>, name: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    get_or_create_category(&conn, &name).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn batch_save_cards(db: State<AppDb>, cards: Vec<Card>) -> Result<(), String> {
    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    for card in cards {
        let cat_id = get_or_create_category(&tx, &card.category).map_err(|e| e.to_string())?;
        let now = now_iso();
        let mastered = if card.mastered { 1 } else { 0 };
        tx.execute(
            "INSERT INTO cards (id, question, answer, category_id, mastered, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
             ON CONFLICT(id) DO UPDATE SET
               question = excluded.question,
               answer = excluded.answer,
               category_id = excluded.category_id,
               mastered = excluded.mastered,
               updated_at = excluded.updated_at",
            params![card.id, card.question, card.answer, cat_id, mastered, now],
        )
        .map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn record_group_completed(db: State<AppDb>) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let current: i64 = conn
        .query_row(
            "SELECT value FROM meta WHERE key = 'groups_completed'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    conn.execute(
        "INSERT INTO meta (key, value) VALUES ('groups_completed', ?1)
         ON CONFLICT(key) DO UPDATE SET value = ?1",
        params![current + 1],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn load_unmastered(db: State<AppDb>) -> Result<Vec<Card>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT c.id, c.question, c.answer, c.mastered, COALESCE(g.name, '未分类')
             FROM cards c LEFT JOIN categories g ON c.category_id = g.id
             WHERE c.mastered = 0 AND c.id IN (SELECT DISTINCT card_id FROM review_logs)
             ORDER BY c.rowid",
        )
        .map_err(|e| e.to_string())?;
    let cards = stmt
        .query_map([], row_to_card)
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    Ok(cards)
}

#[tauri::command(rename_all = "snake_case")]
pub fn export_json(app: tauri::AppHandle, db: State<AppDb>) -> Result<String, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let cards = load_all_cards(&conn).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare("SELECT name FROM categories ORDER BY sort_order, name")
        .map_err(|e| e.to_string())?;
    let categories = stmt
        .query_map([], |r| r.get::<_, String>(0))
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    let data = serde_json::json!({
        "version": 1,
        "exportedAt": now_iso(),
        "cards": cards,
        "categories": categories,
    });
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let path = dir.join("cardlearn-backup.json");
    let json = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
    std::fs::write(&path, json).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command(rename_all = "snake_case")]
pub fn import_json(db: State<AppDb>, json: String) -> Result<usize, String> {
    let value: serde_json::Value =
        serde_json::from_str(&json).map_err(|e| format!("JSON 解析失败：{}", e))?;
    let version = value.get("version").and_then(|v| v.as_i64()).unwrap_or(0);
    if version != 1 {
        return Err("备份版本不匹配，无法导入".into());
    }
    let cards: Vec<Card> = match value.get("cards") {
        Some(v) => serde_json::from_value(v.clone())
            .map_err(|e| format!("cards 字段解析失败：{}", e))?,
        None => return Err("备份中缺少 cards 字段".into()),
    };
    if cards.is_empty() {
        return Err("备份中没有卡片".into());
    }

    let mut conn = db.0.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    for card in &cards {
        let cat_id = get_or_create_category(&tx, &card.category).map_err(|e| e.to_string())?;
        let now = now_iso();
        let mastered = if card.mastered { 1 } else { 0 };
        tx.execute(
            "INSERT INTO cards (id, question, answer, category_id, mastered, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
             ON CONFLICT(id) DO UPDATE SET
               question = excluded.question,
               answer = excluded.answer,
               category_id = excluded.category_id,
               mastered = excluded.mastered,
               updated_at = excluded.updated_at",
            params![card.id, card.question, card.answer, cat_id, mastered, now],
        )
        .map_err(|e| e.to_string())?;
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(cards.len())
}
