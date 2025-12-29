const imageInput = document.getElementById("receiptImage");
const preview = document.getElementById("preview");
const analyzeBtn = document.getElementById("analyzeBtn");

analyzeBtn.addEventListener("click", async () => {
  const file = imageInput.files[0];
  if (!file) {
    alert("画像を選択してください");
    return;
  }

  preview.innerHTML = "";

  const img = document.createElement("img");
  img.src = URL.createObjectURL(file);
  preview.appendChild(img);

  const base64 = await toBase64(file);

  let response;
  try {
    response = await fetch(
      "https://vision.googleapis.com/v1/images:annotate?key=AIzaSyDV7AYIt_te6zOkIJCyhXNJYMV4h_eH94c",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          requests: [
            {
              image: { content: base64 },
              features: [{ type: "TEXT_DETECTION" }]
            }
          ]
        })
      }
    );
  } catch (e) {
    alert("通信に失敗しました");
    return;
  }

  const data = await response.json();
  console.log(data);

  if (!data.responses || !data.responses[0]) {
    alert("OCRに失敗しました（APIエラー）");
    return;
  }

  let text = "OCR結果なし";
  if (data.responses[0].fullTextAnnotation) {
    text = data.responses[0].fullTextAnnotation.text;
  }

const receipt = extractReceiptData(text);
const category = classifyExpense(text, receipt.store);

const result = document.createElement("div");
result.innerHTML = `
  <h3>抽出結果</h3>
  <p>📅 日付：${receipt.date || "不明"}</p>
  <p>🏪 店名：${receipt.store || "不明"}</p>
  <p>💴 金額：${receipt.amount || "不明"}</p>
  <p>📂 勘定科目：${category}</p>
`;

preview.appendChild(result);
});

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function extractReceiptData(text) {
  const lines = text.split("\n").map(l => l.trim()).filter(l => l);

  // 日付（2024/11/10 or 2024-11-10）
  const dateRegex = /(\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})/;
  let date = "";
  for (const line of lines) {
    const match = line.match(dateRegex);
    if (match) {
      date = match[1];
      break;
    }
  }

  // 金額（合計 / TOTAL）
  const amountRegex = /(合計|総計|TOTAL)[^\d]*([\d,]+)/i;
  let amount = "";
  for (const line of lines) {
    const match = line.match(amountRegex);
    if (match) {
      amount = match[2].replace(/,/g, "");
      break;
    }
  }

  // 店名（最初の行）
  const store = lines[0] || "";

  return { date, store, amount };
}
function classifyExpense(text, store) {
  const source = (text + " " + store).toLowerCase();

  if (source.match(/セブン|ローソン|ファミマ|amazon|楽天/)) {
    return "消耗品費";
  }

  if (source.match(/jr|電車|バス|タクシー|交通/)) {
    return "旅費交通費";
  }

  if (source.match(/ホテル|宿泊/)) {
    return "旅費交通費";
  }

  if (source.match(/ソフト|アプリ|サブスク|domain|server/)) {
    return "通信費";
  }

  return "消耗品費";
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("service-worker.js")
    .then(() => console.log("Service Worker registered"));
}
