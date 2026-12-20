use serde::{Deserialize, Serialize};

// DeepSeek 接入配置。
// API Key 从 src-tauri/key.txt 读取（该文件已加入 .gitignore，不提交仓库）。
const API_BASE: &str = "https://api.deepseek.com";
// 可切换为 "deepseek-flash"（更快更便宜）
const MODEL: &str = "deepseek-v4-pro";
const API_KEY: &str = include_str!("../key.txt");

#[derive(Serialize)]
struct ChatRequest {
    model: String,
    messages: Vec<Msg>,
    temperature: f64,
    max_tokens: u32,
}

#[derive(Serialize)]
struct Msg {
    role: String,
    content: String,
}

#[derive(Deserialize)]
struct ChatResponse {
    choices: Vec<Choice>,
}

#[derive(Deserialize)]
struct Choice {
    message: RespMessage,
}

#[derive(Deserialize)]
struct RespMessage {
    content: String,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct CardDraft {
    pub question: String,
    pub answer: String,
    pub category: String,
}

#[tauri::command(rename_all = "snake_case")]
pub async fn generate_cards(text: String) -> Result<Vec<CardDraft>, String> {
    if text.trim().is_empty() {
        return Err("请输入要生成卡片的内容".into());
    }

    let key = API_KEY.trim();
    if key.is_empty() || key.starts_with("PASTE") {
        return Err("未配置 API Key：请在 src-tauri/key.txt 填入你的 DeepSeek API Key 后重新运行".into());
    }

    let system = "你是课程知识点卡片生成器。把用户提供的课程内容切分成若干张问答卡。只输出一个 JSON 对象，格式严格为 {\"cards\":[{\"question\":\"题面\",\"answer\":\"答案\",\"category\":\"分类\"}]}。不要输出 JSON 以外的任何文字。question 是简洁的问题或名词，answer 是准确完整的解释，category 用 2~4 个字概括所属章节或主题。";
    let user = format!("请把下面这段课程内容切成 5~20 张卡片：\n\n{}", text);

    let body = ChatRequest {
        model: MODEL.to_string(),
        messages: vec![
            Msg {
                role: "system".into(),
                content: system.into(),
            },
            Msg {
                role: "user".into(),
                content: user,
            },
        ],
        temperature: 0.3,
        max_tokens: 4000,
    };

    let client = reqwest::Client::new();
    let resp: ChatResponse = client
        .post(format!("{}/chat/completions", API_BASE))
        .header("Authorization", format!("Bearer {}", key))
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("请求 AI 失败：{}", e))?
        .json()
        .await
        .map_err(|e| format!("解析 AI 响应失败：{}", e))?;

    let choice = resp.choices.into_iter().next().ok_or("AI 没有返回任何结果")?;
    parse_cards(&choice.message.content)
}

fn parse_cards(content: &str) -> Result<Vec<CardDraft>, String> {
    let trimmed = content.trim();
    let value = if let Ok(v) = serde_json::from_str::<serde_json::Value>(trimmed) {
        v
    } else {
        let start = trimmed.find('{').ok_or("AI 输出中找不到 JSON")?;
        let end = trimmed.rfind('}').ok_or("AI 输出中找不到 JSON")?;
        serde_json::from_str::<serde_json::Value>(&trimmed[start..=end])
            .map_err(|e| format!("AI 输出 JSON 解析失败：{}", e))?
    };

    let arr = value
        .get("cards")
        .and_then(|v| v.as_array())
        .or_else(|| value.as_array())
        .ok_or("AI 返回的 JSON 缺少 cards 数组")?;

    let mut drafts = Vec::new();
    for item in arr {
        let question = item
            .get("question")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let answer = item
            .get("answer")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let category = item
            .get("category")
            .and_then(|v| v.as_str())
            .unwrap_or("未分类")
            .trim()
            .to_string();
        if !question.is_empty() && !answer.is_empty() {
            drafts.push(CardDraft {
                question,
                answer,
                category,
            });
        }
    }
    if drafts.is_empty() {
        return Err("AI 没有生成任何有效卡片".into());
    }
    Ok(drafts)
}
