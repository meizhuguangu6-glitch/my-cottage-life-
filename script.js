
document.addEventListener("DOMContentLoaded", () => {

  const $ = id => document.getElementById(id);

  // データ保存
  const load = key => JSON.parse(localStorage.getItem(key) || "[]");
  const save = (key, data) =>
    localStorage.setItem(key, JSON.stringify(data));

  const escapeHTML = value => String(value).replace(
    /[&<>"']/g,
    c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    })[c]
  );

  const today = new Date().toLocaleDateString("sv-SE");

  $("today").textContent = today;
  $("diaryDate").value = today;
  $("scheduleDate").value = today;
  $("moneyDate").value = today;

  // 日記
  function renderDiary() {
    const data = load("cottageDiary");

    $("diaryList").innerHTML = data
      .slice().reverse().map((item, i) => `
        <div class="record-card">
          <small>${escapeHTML(item.date)}</small>
          <p>${escapeHTML(item.text).replace(/\n/g, "<br>")}</p>
          <button data-delete="diary" data-index="${data.length - 1 - i}">
            削除
          </button>
        </div>
      `).join("");
  }

  $("saveDiary").addEventListener("click", () => {
    const text = $("diaryText").value.trim();
    if (!text) return alert("日記を書いてね。");

    const data = load("cottageDiary");
    data.push({
      date: $("diaryDate").value,
      text
    });

    save("cottageDiary", data);
    $("diaryText").value = "";
    renderDiary();
    alert("日記を保存したよ！");
  });

  // スケジュール
  function renderSchedule() {
    const data = load("cottageSchedule");
    const selected = $("scheduleDate").value;

    const items = data
      .filter(item => item.date === selected)
      .sort((a, b) => a.time.localeCompare(b.time));

    $("scheduleList").innerHTML = `
      <div class="timeline">
        ${items.map(item => `
          <div class="timeline-item">
            <div class="timeline-time">${escapeHTML(item.time)}</div>
            <div class="timeline-dot"></div>
            <div class="timeline-content">
              <strong>${escapeHTML(item.title)}</strong>
              <button data-edit-schedule="${item.id}">編集</button>
              <button data-delete="schedule" data-id="${item.id}">削除</button>
            </div>
          </div>
        `).join("")}
      </div>
      ${items.length === 0 ? "<p>今日はまだ予定がありません。</p>" : ""}
    `;
  }

  $("scheduleDate").addEventListener("change", renderSchedule);

  $("addSchedule").addEventListener("click", () => {
    const time = $("scheduleTime").value;
    const title = $("scheduleTitle").value.trim();
    const date = $("scheduleDate").value;

    if (!time || !title || !date) {
      return alert("日付・時間・予定を入力してね！");
    }

    const data = load("cottageSchedule");
    data.push({
      id: Date.now(),
      date,
      time,
      title
    });

    save("cottageSchedule", data);
    $("scheduleTitle").value = "";
    $("scheduleTime").value = "";
    renderSchedule();
    alert("予定を追加したよ！");
  });

  // 健康記録
  function renderHealth() {
    const data = load("cottageHealth");

    $("healthList").innerHTML = data.slice().reverse().map(item => `
      <div class="record-card">
        <strong>${escapeHTML(item.date)}</strong>
        <p>睡眠：${escapeHTML(item.sleep)}時間</p>
        <p>体調：${escapeHTML(item.condition)}</p>
        <p>気分：${escapeHTML(item.mood)}</p>
      </div>
    `).join("");
  }

  $("saveHealth").addEventListener("click", () => {
    const sleep = $("sleepHours").value;

    if (sleep === "" || Number(sleep) < 0 || Number(sleep) > 24) {
      return alert("睡眠時間を入力してね。");
    }

    const data = load("cottageHealth");
    data.push({
      date: today,
      sleep,
      condition: $("condition").value,
      mood: $("mood").value
    });

    save("cottageHealth", data);
    renderHealth();
    alert("健康記録を保存したよ！");
  });

// 家計簿（予定表と同じく選んだ日付ごとに表示・集計を更新）
 function renderMoney() {
    const data = load("cottageMoney");
    const selectedDate = $("moneyDate").value || today;
    const dayItems = data.filter(item => item.date === selectedDate);

    const income = dayItems
      .filter(x => x.type === "収入")
      .reduce((sum, x) => sum + Number(x.amount), 0);

    const expenseItems = dayItems.filter(x => x.type === "支出");
    const expense = expenseItems
      .reduce((sum, x) => sum + Number(x.amount), 0);

    $("moneySummary").innerHTML = `
      <p><strong>${escapeHTML(selectedDate)} のまとめ</strong></p>
      <p>収入：¥${income.toLocaleString("ja-JP")}</p>
      <p>支出：¥${expense.toLocaleString("ja-JP")}</p>
      <p>差額：¥${(income - expense).toLocaleString("ja-JP")}</p>
    `;

    // 選んだ日を含む直近7日間の「支出」を日ごとに比較するグラフ
    const chartEl = $("moneyChart");
    if (chartEl) {
      const base = new Date(`${selectedDate}T00:00:00`);
      const validBase = Number.isNaN(base.getTime()) ? new Date(`${today}T00:00:00`) : base;

      const days = [];
      for (let offset = -6; offset <= 0; offset++) {
        const d = new Date(validBase);
        d.setDate(validBase.getDate() + offset);
        const key = d.toLocaleDateString("sv-SE");
        const dayExpense = data
          .filter(item => item.date === key && item.type === "支出")
          .reduce((sum, item) => sum + Number(item.amount), 0);
        days.push({ date: key, label: key.slice(5), amount: dayExpense });
      }

      const maxVal = Math.max(...days.map(d => d.amount), 1);
      const hasAnyExpense = days.some(d => d.amount > 0);

      const barsHtml = days.map(d => {
        const barWidth = d.amount > 0 ? Math.max(6, Math.round((d.amount / maxVal) * 180)) : 0;
        const isSelected = d.date === selectedDate;
        return `
          <div style="margin: 8px 0;">
            <div style="font-size: 12px; margin-bottom: 3px;">
              ${isSelected ? "▶ " : ""}${escapeHTML(d.label)}：¥${d.amount.toLocaleString("ja-JP")}
            </div>
            <svg width="200" height="16" viewBox="0 0 200 16" shape-rendering="crispEdges">
              <rect x="0" y="0" width="180" height="16" fill="#ead6d2" />
              <rect x="0" y="0" width="${barWidth}" height="16" fill="${isSelected ? "#482632" : "#713748"}" />
            </svg>
          </div>
        `;
      }).join("");

      chartEl.innerHTML = `
        <div class="record-card">
          <strong>日ごとの支出比較（${escapeHTML(days[0].label)} 〜 ${escapeHTML(days[days.length - 1].label)}）</strong>
          ${hasAnyExpense ? "" : `<p><small>この期間の支出はまだありません。</small></p>`}
          ${barsHtml}
        </div>
      `;
    }

    $("moneyList").innerHTML = dayItems.length === 0
      ? "<p>この日の記録はまだありません。</p>"
      : dayItems.slice().reverse().map(item => `
        <div class="record-card">
          <small>${escapeHTML(item.date)} / ${escapeHTML(item.category)}</small>
          <p>${escapeHTML(item.name)}</p>
          <strong>${escapeHTML(item.type)}：¥${Number(item.amount).toLocaleString("ja-JP")}</strong>
          <button data-delete="money" data-id="${item.id}">削除</button>
        </div>
      `).join("");
  }

  $("moneyDate").addEventListener("change", renderMoney);

  $("addMoney").addEventListener("click", () => {
    const name = $("moneyName").value.trim();
    const amount = Number($("moneyAmount").value);
    const date = $("moneyDate").value || today;

    if (!name || !Number.isFinite(amount) || amount <= 0) {
      return alert("内容と金額を正しく入力してね。");
    }

    const data = load("cottageMoney");
    data.push({
      id: Date.now(),
      date,
      type: $("moneyType").value,
      name,
      amount,
      category: $("moneyCategory").value
    });

    save("cottageMoney", data);
    $("moneyName").value = "";
    $("moneyAmount").value = "";
    renderMoney();
  });

  // スケジュールの編集
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-edit-schedule]");
    if (!button) return;

    const id = Number(button.dataset.editSchedule);
    const data = load("cottageSchedule");
    const item = data.find(item => item.id === id);

    if (!item) return;

    const newTitle = prompt("予定の名前を変更してね", item.title);
    if (newTitle === null || !newTitle.trim()) return;

    const newTime = prompt("時間を変更してね（例：15:30）", item.time);
    if (newTime === null || !newTime.trim()) return;

    item.title = newTitle.trim();
    item.time = newTime.trim();

    save("cottageSchedule", data);
    renderSchedule();
  });

  // 記録の削除
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-delete]");
    if (!button) return;

    if (!confirm("この記録を削除する？")) return;

    const type = button.dataset.delete;
    const key = {
      diary: "cottageDiary",
      schedule: "cottageSchedule",
      money: "cottageMoney"
    }[type];

    let data = load(key);

    if (type === "diary") {
      data.splice(Number(button.dataset.index), 1);
    } else {
      data = data.filter(item =>
        item.id !== Number(button.dataset.id)
      );
    }

    save(key, data);
    renderAll();
  });

  // 全画面の再表示
  function renderAll() {
    renderDiary();
    renderSchedule();
    renderHealth();
    renderMoney();
  }


  // =========================
  // MY CHARACTER CREATOR
  // =========================
// =========================
  // MY CHARACTER CREATOR
  // =========================

  const defaultCharacter = {
    name: "",
    appearanceType: "girl",
    skin: "#f7d9c5",
    body: "standard",
    hairStyle: "long",
    hairColor: "#50372e",
    bangs: "straight",
    eyes: "round",
    eyeColor: "#49302a",
    expression: "smile",
    clothes: "dress",
    clothesColor: "#803e50",
    shoes: "boots",
    accessory: "none",
    headAccessory: "none",
    other: "none"
  };

  let character = {
    ...defaultCharacter,
    ...JSON.parse(localStorage.getItem("cottageCharacter") || "{}")
  };
 
const characterParts = {
  base: {
    skin: [
      { name: "色白", color: "#f7d9c5" },
      { name: "ピンク肌", color: "#f2c5b5" },
      { name: "ナチュラル", color: "#e9b995" },
      { name: "健康的", color: "#d99c76" },
      { name: "小麦色", color: "#bd825f" },
      { name: "褐色", color: "#925d48" }
    ],
    body: [
      { name: "スタンダード", value: "standard" },
      { name: "ふんわり", value: "soft" }
    ]
  },

  hair: {
    style: [
      { name: "ショート", value: "short" },
      { name: "ボブ", value: "bob" },
      { name: "ミディアム", value: "medium" },
      { name: "ロング", value: "long" },
      { name: "ツイン", value: "twin" },
      { name: "ポニーテール", value: "ponytail" },
      { name: "お団子", value: "bun" },
      { name: "三つ編み", value: "braid" }
    ],
    color: [
      { name: "ブラック", color: "#30232c" },
      { name: "アッシュブラック", color: "#49434b" },
      { name: "ダークブラウン", color: "#50372e" },
      { name: "ブラウン", color: "#79503b" },
      { name: "ミルクティー", color: "#b99575" },
      { name: "ブロンド", color: "#d9b46c" },
      { name: "シルバー", color: "#c4c3cb" },
      { name: "ホワイト", color: "#eee8e2" },
      { name: "ピンク", color: "#c77d91" },
      { name: "ラベンダー", color: "#a68bb9" },
      { name: "ブルー", color: "#6689a8" },
      { name: "レッド", color: "#984d58" }
    ],
    bangs: [
      { name: "ぱっつん", value: "straight" },
      { name: "横分け", value: "side" },
      { name: "センター分け", value: "center" },
      { name: "シースルー", value: "see-through" },
      { name: "かきあげ", value: "swept" }
    ]
  },

  face: {
    eyes: [
      { name: "まる目", value: "round" },
      { name: "たれ目", value: "soft" },
      { name: "つり目", value: "sharp" },
      { name: "切れ長", value: "narrow" },
      { name: "ぱっちり", value: "wide" }
    ],
    eyeColor: [
      { name: "ダークブラウン", color: "#49302a" },
      { name: "ブラウン", color: "#684331" },
      { name: "アンバー", color: "#b77a35" },
      { name: "レッド", color: "#a94d58" },
      { name: "ワインレッド", color: "#743747" },
      { name: "ピンク", color: "#cf829b" },
      { name: "ブルー", color: "#6689a8" },
      { name: "アクア", color: "#70aeb0" },
      { name: "グリーン", color: "#66866b" },
      { name: "パープル", color: "#8970a7" },
      { name: "グレー", color: "#858995" }
    ],
    expression: [
      { name: "にっこり", value: "smile" },
      { name: "おだやか", value: "calm" },
      { name: "きりっ", value: "cool" },
      { name: "照れ顔", value: "shy" },
      { name: "困り顔", value: "worried" },
      { name: "ウインク", value: "wink" }
    ]
  },

  clothes: {
    style: [
      { name: "ワンピース", value: "dress" },
      { name: "シャツ", value: "shirt" },
      { name: "セーラー", value: "sailor" },
      { name: "カーディガン", value: "cardigan" },
      { name: "ゴシック", value: "gothic" },
      { name: "和服", value: "kimono" },
      { name: "パーカー", value: "hoodie" },
      { name: "ジャケット", value: "jacket" }
    ],
    color: [
      { name: "ボルドー", color: "#803e50" },
      { name: "ローズ", color: "#b76c7d" },
      { name: "アイボリー", color: "#eee2ce" },
      { name: "ベージュ", color: "#cbb69b" },
      { name: "ブラウン", color: "#79503b" },
      { name: "ネイビー", color: "#39475d" },
      { name: "ブルーグレー", color: "#718493" },
      { name: "ブラック", color: "#383039" },
      { name: "グレー", color: "#99949a" },
      { name: "ラベンダー", color: "#aa91b8" },
      { name: "セージ", color: "#8a9b83" },
      { name: "ホワイト", color: "#f5eee6" }
    ],

bottoms: [
  { name: "なし", value: "none" },
  { name: "プリーツスカート", value: "pleated" },
  { name: "フレアスカート", value: "flare" },
  { name: "タイトスカート", value: "tight" },
  { name: "ロングスカート", value: "long" },
  { name: "チェック柄スカート", value: "check" }
],
bottomColor: [
  { name: "ボルドー", color: "#803e50" },
  { name: "ローズ", color: "#b76c7d" },
  { name: "アイボリー", color: "#eee2ce" },
  { name: "ベージュ", color: "#cbb69b" },
  { name: "ブラウン", color: "#79503b" },
  { name: "ネイビー", color: "#39475d" },
  { name: "ブラック", color: "#383039" },
  { name: "グレー", color: "#99949a" }
],

    shoes: [
      { name: "ブーツ", value: "boots" },
      { name: "ローファー", value: "loafer" },
      { name: "パンプス", value: "pumps" },
      { name: "スニーカー", value: "sneakers" },
      { name: "サンダル", value: "sandals" }
    ]
  },

  accessories: {
    accessory: [
      { name: "なし", value: "none" },
      { name: "リボン", value: "ribbon" },
      { name: "ネックレス", value: "necklace" },
      { name: "チョーカー", value: "choker" },
      { name: "イヤリング", value: "earrings" },
      { name: "眼鏡", value: "glasses" },
      { name: "眼帯", value: "eyepatch" }
    ],
    headAccessory: [
      { name: "なし", value: "none" },
      { name: "ヘッドドレス", value: "headdress" },
      { name: "小さな帽子", value: "hat" },
      { name: "カチューシャ", value: "headband" },
      { name: "花飾り", value: "flower" },
      { name: "ヘアピン", value: "hairpin" },
      { name: "猫耳", value: "catears" }
    ]
  },

  other: {
    other: [
      { name: "なし", value: "none" },
      { name: "ほっぺの赤み", value: "blush" },
      { name: "そばかす", value: "freckles" }
    ]
  }
};


  // 選択肢を作る
  function createCharacterOptions(id, options, property, colorMode = false) {
    const container = $(id);
    if (!container) return;

    container.innerHTML = options.map(option => {
      const value = colorMode ? option.color : option.value;
      const selected = character[property] === value;

      return `
        <button type="button"
          class="${selected ? "selected" : ""}"
          data-character-property="${property}"
          data-character-value="${value}"
          ${colorMode ? `style="border-bottom:5px solid ${value}"` : ""}>
          ${option.name}
        </button>
      `;
    }).join("");
  }

  function renderCharacterOptions() {
    createCharacterOptions("skinOptions", characterParts.base.skin, "skin", true);
    createCharacterOptions("bodyOptions", characterParts.base.body, "body");

    createCharacterOptions("hairStyleOptions", characterParts.hair.style, "hairStyle");
    createCharacterOptions("hairColorOptions", characterParts.hair.color, "hairColor", true);
    createCharacterOptions("bangsOptions", characterParts.hair.bangs, "bangs");

    createCharacterOptions("eyeOptions", characterParts.face.eyes, "eyes");
    createCharacterOptions("eyeColorOptions", characterParts.face.eyeColor, "eyeColor", true);
    createCharacterOptions("expressionOptions", characterParts.face.expression, "expression");

    createCharacterOptions("clothesOptions", characterParts.clothes.style, "clothes");
    createCharacterOptions("clothesColorOptions", characterParts.clothes.color, "clothesColor", true);

createCharacterOptions(
  "bottomsOptions",
  characterParts.clothes.bottoms,
  "bottoms"
);

createCharacterOptions(
  "bottomColorOptions",
  characterParts.clothes.bottomColor,
  "bottomColor",
  true
);
    createCharacterOptions("shoesOptions", characterParts.clothes.shoes, "shoes");

    createCharacterOptions("accessoryOptions", characterParts.accessories.accessory, "accessory");
    createCharacterOptions("headAccessoryOptions", characterParts.accessories.headAccessory, "headAccessory");
    createCharacterOptions("otherOptions", characterParts.other.other, "other");
  }

  // ドット絵プレビュー


function renderCharacterPreview() {
  const preview = $("characterPreview");
  if (!preview) return;

  const c = character;

  // 髪型
 
  // 髪型
  let hair = "";

  if (c.hairStyle === "short") {
    hair = `
      <rect x="48" y="37" width="64" height="38" fill="${c.hairColor}"/>
      <rect x="42" y="49" width="12" height="40" fill="${c.hairColor}"/>
      <rect x="106" y="49" width="12" height="40" fill="${c.hairColor}"/>
      <rect x="48" y="32" width="12" height="8" fill="${c.hairColor}"/>
      <rect x="60" y="27" width="24" height="10" fill="${c.hairColor}"/>
      <rect x="84" y="32" width="20" height="8" fill="${c.hairColor}"/>
    `;

  } else if (c.hairStyle === "bob") {
    hair = `
      <rect x="42" y="38" width="76" height="55" fill="${c.hairColor}"/>
      <rect x="35" y="53" width="13" height="65" fill="${c.hairColor}"/>
      <rect x="112" y="53" width="13" height="65" fill="${c.hairColor}"/>
      <rect x="42" y="105" width="13" height="10" fill="${c.hairColor}"/>
      <rect x="105" y="105" width="13" height="10" fill="${c.hairColor}"/>
      <rect x="50" y="30" width="20" height="12" fill="${c.hairColor}"/>
      <rect x="70" y="25" width="25" height="12" fill="${c.hairColor}"/>
      <rect x="95" y="31" width="15" height="11" fill="${c.hairColor}"/>
    `;

  } else if (c.hairStyle === "medium") {
    hair = `
      <rect x="42" y="38" width="76" height="65" fill="${c.hairColor}"/>
      <rect x="35" y="53" width="13" height="82" fill="${c.hairColor}"/>
      <rect x="112" y="53" width="13" height="82" fill="${c.hairColor}"/>
      <rect x="30" y="90" width="8" height="35" fill="${c.hairColor}"/>
      <rect x="122" y="90" width="8" height="35" fill="${c.hairColor}"/>
      <rect x="50" y="30" width="18" height="12" fill="${c.hairColor}"/>
      <rect x="68" y="25" width="28" height="12" fill="${c.hairColor}"/>
      <rect x="96" y="32" width="14" height="10" fill="${c.hairColor}"/>
    `;

  } else if (c.hairStyle === "twin") {
    hair = `
      <rect x="48" y="37" width="64" height="40" fill="${c.hairColor}"/>
      <rect x="35" y="55" width="15" height="65" fill="${c.hairColor}"/>
      <rect x="110" y="55" width="15" height="65" fill="${c.hairColor}"/>
      <rect x="28" y="70" width="10" height="35" fill="${c.hairColor}"/>
      <rect x="122" y="70" width="10" height="35" fill="${c.hairColor}"/>
      <rect x="48" y="30" width="20" height="12" fill="${c.hairColor}"/>
      <rect x="68" y="25" width="28" height="12" fill="${c.hairColor}"/>
      <rect x="28" y="58" width="14" height="12" fill="#bd657d"/>
      <rect x="118" y="58" width="14" height="12" fill="#bd657d"/>
    `;

  } else if (c.hairStyle === "ponytail") {
    hair = `
      <rect x="48" y="37" width="64" height="48" fill="${c.hairColor}"/>
      <rect x="105" y="42" width="15" height="55" fill="${c.hairColor}"/>
      <rect x="115" y="68" width="13" height="52" fill="${c.hairColor}"/>
      <rect x="120" y="105" width="12" height="30" fill="${c.hairColor}"/>
      <rect x="42" y="52" width="12" height="35" fill="${c.hairColor}"/>
      <rect x="50" y="30" width="18" height="12" fill="${c.hairColor}"/>
      <rect x="68" y="25" width="28" height="12" fill="${c.hairColor}"/>
      <rect x="96" y="32" width="14" height="10" fill="${c.hairColor}"/>
      <rect x="104" y="48" width="10" height="7" fill="#bd657d"/>
    `;

  } else if (c.hairStyle === "bun") {
    hair = `
      <rect x="48" y="38" width="64" height="48" fill="${c.hairColor}"/>
      <rect x="42" y="52" width="12" height="45" fill="${c.hairColor}"/>
      <rect x="106" y="52" width="12" height="45" fill="${c.hairColor}"/>
      <rect x="65" y="19" width="30" height="20" fill="${c.hairColor}"/>
      <rect x="60" y="24" width="10" height="12" fill="${c.hairColor}"/>
      <rect x="90" y="24" width="10" height="12" fill="${c.hairColor}"/>
      <rect x="74" y="20" width="12" height="5" fill="#ffffff" opacity=".2"/>
    `;

  } else if (c.hairStyle === "braid") {
    hair = `
      <rect x="42" y="38" width="76" height="65" fill="${c.hairColor}"/>
      <rect x="35" y="53" width="13" height="90" fill="${c.hairColor}"/>
      <rect x="112" y="53" width="13" height="90" fill="${c.hairColor}"/>
      <rect x="38" y="90" width="8" height="12" fill="#ffffff" opacity=".2"/>
      <rect x="38" y="108" width="8" height="12" fill="#ffffff" opacity=".2"/>
      <rect x="114" y="90" width="8" height="12" fill="#ffffff" opacity=".2"/>
      <rect x="114" y="108" width="8" height="12" fill="#ffffff" opacity=".2"/>
      <rect x="50" y="30" width="18" height="12" fill="${c.hairColor}"/>
      <rect x="68" y="25" width="28" height="12" fill="${c.hairColor}"/>
      <rect x="96" y="32" width="14" height="10" fill="${c.hairColor}"/>
    `;

  } else {
    hair = `
      <rect x="42" y="38" width="76" height="65" fill="${c.hairColor}"/>
      <rect x="35" y="52" width="12" height="105" fill="${c.hairColor}"/>
      <rect x="113" y="52" width="12" height="105" fill="${c.hairColor}"/>
      <rect x="30" y="85" width="10" height="55" fill="${c.hairColor}"/>
      <rect x="120" y="85" width="10" height="55" fill="${c.hairColor}"/>
      <rect x="50" y="30" width="18" height="12" fill="${c.hairColor}"/>
      <rect x="68" y="25" width="30" height="12" fill="${c.hairColor}"/>
      <rect x="98" y="32" width="14" height="10" fill="${c.hairColor}"/>
    `;
  }

  // 前髪
 
  // 前髪
  let bangs = "";

  if (c.bangs === "straight") {
    bangs = `
      <rect x="48" y="48" width="64" height="10" fill="${c.hairColor}"/>
      <rect x="52" y="58" width="10" height="8" fill="${c.hairColor}"/>
      <rect x="70" y="58" width="10" height="6" fill="${c.hairColor}"/>
      <rect x="92" y="58" width="12" height="8" fill="${c.hairColor}"/>
    `;

  } else if (c.bangs === "center") {
    bangs = `
      <rect x="48" y="45" width="30" height="12" fill="${c.hairColor}"/>
      <rect x="82" y="45" width="30" height="12" fill="${c.hairColor}"/>
      <rect x="55" y="55" width="15" height="12" fill="${c.hairColor}"/>
      <rect x="90" y="55" width="15" height="12" fill="${c.hairColor}"/>
    `;

  } else if (c.bangs === "see-through") {
    bangs = `
      <rect x="48" y="46" width="64" height="7" fill="${c.hairColor}"/>
      <rect x="53" y="53" width="5" height="12" fill="${c.hairColor}"/>
      <rect x="65" y="53" width="5" height="9" fill="${c.hairColor}"/>
      <rect x="79" y="53" width="5" height="12" fill="${c.hairColor}"/>
      <rect x="94" y="53" width="5" height="9" fill="${c.hairColor}"/>
      <rect x="105" y="53" width="5" height="12" fill="${c.hairColor}"/>
    `;

  } else if (c.bangs === "swept") {
    bangs = `
      <rect x="48" y="44" width="64" height="9" fill="${c.hairColor}"/>
      <rect x="48" y="53" width="18" height="9" fill="${c.hairColor}"/>
      <rect x="66" y="62" width="18" height="8" fill="${c.hairColor}"/>
      <rect x="84" y="57" width="18" height="8" fill="${c.hairColor}"/>
      <rect x="102" y="50" width="10" height="8" fill="${c.hairColor}"/>
    `;

  } else {
    bangs = `
      <rect x="48" y="45" width="64" height="9" fill="${c.hairColor}"/>
      <rect x="48" y="54" width="20" height="9" fill="${c.hairColor}"/>
      <rect x="68" y="63" width="18" height="8" fill="${c.hairColor}"/>
      <rect x="86" y="54" width="18" height="9" fill="${c.hairColor}"/>
    `;
  }


  // 目
  const eyeColor = c.eyeColor || "#49302a";

  let eyes = "";

  if (c.eyes === "sharp") {
    eyes = `
      <rect x="57" y="79" width="18" height="4" fill="${eyeColor}"/>
      <rect x="85" y="79" width="18" height="4" fill="${eyeColor}"/>
      <rect x="60" y="83" width="12" height="7" fill="${eyeColor}"/>
      <rect x="88" y="83" width="12" height="7" fill="${eyeColor}"/>
      <rect x="63" y="84" width="4" height="4" fill="#ffffff"/>
      <rect x="91" y="84" width="4" height="4" fill="#ffffff"/>
    `;

  } else if (c.eyes === "narrow") {
    eyes = `
      <rect x="57" y="82" width="19" height="5" fill="${eyeColor}"/>
      <rect x="84" y="82" width="19" height="5" fill="${eyeColor}"/>
      <rect x="62" y="83" width="8" height="4" fill="#ffffff"/>
      <rect x="89" y="83" width="8" height="4" fill="#ffffff"/>
    `;

  } else if (c.eyes === "wide") {
    eyes = `
      <rect x="57" y="76" width="19" height="17" fill="#ffffff"/>
      <rect x="84" y="76" width="19" height="17" fill="#ffffff"/>
      <rect x="62" y="79" width="10" height="12" fill="${eyeColor}"/>
      <rect x="89" y="79" width="10" height="12" fill="${eyeColor}"/>
      <rect x="64" y="79" width="4" height="5" fill="#ffffff"/>
      <rect x="91" y="79" width="4" height="5" fill="#ffffff"/>
      <rect x="57" y="75" width="19" height="3" fill="#49302a"/>
      <rect x="84" y="75" width="19" height="3" fill="#49302a"/>
    `;

  } else if (c.eyes === "soft") {
    eyes = `
      <rect x="57" y="80" width="18" height="5" fill="${eyeColor}"/>
      <rect x="85" y="80" width="18" height="5" fill="${eyeColor}"/>
      <rect x="61" y="84" width="10" height="7" fill="${eyeColor}"/>
      <rect x="89" y="84" width="10" height="7" fill="${eyeColor}"/>
      <rect x="63" y="84" width="4" height="4" fill="#ffffff"/>
      <rect x="91" y="84" width="4" height="4" fill="#ffffff"/>
    `;

  } else {
    eyes = `
      <rect x="57" y="78" width="18" height="13" fill="#ffffff"/>
      <rect x="85" y="78" width="18" height="13" fill="#ffffff"/>
      <rect x="61" y="80" width="11" height="11" fill="${eyeColor}"/>
      <rect x="89" y="80" width="11" height="11" fill="${eyeColor}"/>
      <rect x="63" y="80" width="4" height="5" fill="#ffffff"/>
      <rect x="91" y="80" width="4" height="5" fill="#ffffff"/>
      <rect x="57" y="76" width="18" height="3" fill="#49302a"/>
      <rect x="85" y="76" width="18" height="3" fill="#49302a"/>
    `;
  }


  // 口・表情
  let mouth = "";

  if (c.expression === "smile") {
    // 笑顔
    mouth = `
      <rect x="73" y="106" width="12" height="3" fill="#a45d65"/>
      <rect x="69" y="102" width="4" height="4" fill="#a45d65"/>
      <rect x="85" y="102" width="4" height="4" fill="#a45d65"/>
    `;

  } else if (c.expression === "cool") {
    // クール
    mouth = `
      <rect x="74" y="105" width="12" height="3" fill="#a45d65"/>
    `;

  } else if (c.expression === "shy") {
    // 照れ顔
    mouth = `
      <rect x="75" y="105" width="10" height="3" fill="#a45d65"/>
      <rect x="52" y="99" width="13" height="5" fill="#e99a9d" opacity=".65"/>
      <rect x="95" y="99" width="13" height="5" fill="#e99a9d" opacity=".65"/>
      <rect x="56" y="96" width="4" height="3" fill="#e99a9d"/>
      <rect x="100" y="96" width="4" height="3" fill="#e99a9d"/>
    `;

  } else if (c.expression === "worried") {
    // 困り顔
    mouth = `
      <rect x="75" y="108" width="10" height="3" fill="#a45d65"/>
      <rect x="71" y="105" width="4" height="3" fill="#a45d65"/>
      <rect x="85" y="105" width="4" height="3" fill="#a45d65"/>
      <rect x="57" y="73" width="16" height="3" fill="#49302a"
        transform="rotate(-10 65 74)"/>
      <rect x="87" y="73" width="16" height="3" fill="#49302a"
        transform="rotate(10 95 74)"/>
    `;

    } else if (c.expression === "wink") {
    // ウインク
    mouth = `
      <rect x="75" y="105" width="10" height="3" fill="#a45d65"/>
    `;  
} 
   // 服
  let clothes = "";

  if (c.clothes === "shirt") {
    clothes = `
      <rect x="49" y="139" width="62" height="48" fill="${c.clothesColor}"/>
      <rect x="74" y="139" width="12" height="35" fill="#f7eadb"/>
      <rect x="69" y="139" width="22" height="8" fill="#fff5e9"/>
      <rect x="77" y="150" width="5" height="5" fill="#d4b57c"/>
      <rect x="77" y="162" width="5" height="5" fill="#d4b57c"/>
    `;

  } else if (c.clothes === "sailor") {
    clothes = `
      <rect x="49" y="139" width="62" height="48" fill="${c.clothesColor}"/>
      <path d="M56 139 L80 161 L104 139 L96 177 L64 177 Z" fill="#f3e5d5"/>
      <rect x="77" y="160" width="7" height="12" fill="#803e50"/>
    `;

  } else if (c.clothes === "cardigan") {
    clothes = `
      <rect x="49" y="139" width="62" height="48" fill="${c.clothesColor}"/>
      <rect x="74" y="139" width="12" height="48" fill="#f3e5d5"/>
      <rect x="69" y="139" width="5" height="48" fill="#ffffff" opacity=".2"/>
      <rect x="86" y="139" width="5" height="48" fill="#000000" opacity=".12"/>
      <rect x="77" y="151" width="5" height="5" fill="#d4b57c"/>
      <rect x="77" y="164" width="5" height="5" fill="#d4b57c"/>
    `;

  } else if (c.clothes === "gothic") {
    clothes = `
      <rect x="55" y="139" width="50" height="12" fill="${c.clothesColor}"/>
      <path d="M55 151 L105 151 L120 193 L40 193 Z" fill="${c.clothesColor}"/>
      <rect x="65" y="145" width="30" height="5" fill="#f3e5d5"/>
      <rect x="73" y="155" width="14" height="8" fill="#f3e5d5"/>
      <rect x="75" y="166" width="10" height="8" fill="#803e50"/>
      <rect x="53" y="181" width="54" height="5" fill="#f3e5d5"/>
      <rect x="77" y="176" width="6" height="6" fill="#d4b57c"/>
    `;

  } else if (c.clothes === "kimono") {
    clothes = `
      <rect x="49" y="139" width="62" height="48" fill="${c.clothesColor}"/>
      <path d="M49 139 L80 158 L67 187 L49 187 Z" fill="#f3e5d5"/>
      <path d="M111 139 L80 158 L93 187 L111 187 Z" fill="${c.clothesColor}"/>
      <path d="M49 139 L80 158 L111 139" fill="none" stroke="#d4b57c" stroke-width="3"/>
      <rect x="49" y="169" width="62" height="9" fill="#803e50"/>
      <rect x="75" y="169" width="10" height="9" fill="#d4b57c"/>
    `;

  } else if (c.clothes === "hoodie") {
    clothes = `
      <rect x="49" y="139" width="62" height="48" fill="${c.clothesColor}"/>
      <rect x="65" y="128" width="30" height="17" fill="${c.clothesColor}"/>
      <rect x="72" y="130" width="16" height="8" fill="#000000" opacity=".12"/>
      <rect x="59" y="169" width="42" height="12" fill="#000000" opacity=".12"/>
      <rect x="77" y="139" width="6" height="28" fill="#f3e5d5"/>
    `;

  } else if (c.clothes === "jacket") {
    clothes = `
      <rect x="49" y="139" width="62" height="48" fill="${c.clothesColor}"/>
      <rect x="74" y="139" width="12" height="48" fill="#f3e5d5"/>
      <path d="M49 139 L74 139 L70 153 L55 160 Z" fill="#000000" opacity=".15"/>
      <path d="M111 139 L86 139 L90 153 L105 160 Z" fill="#000000" opacity=".15"/>
      <rect x="77" y="151" width="5" height="5" fill="#d4b57c"/>
      <rect x="77" y="164" width="5" height="5" fill="#d4b57c"/>
    `;

  } else {
    clothes = `
      <rect x="55" y="139" width="50" height="12" fill="${c.clothesColor}"/>
      <path d="M55 151 L105 151 L120 193 L40 193 Z" fill="${c.clothesColor}"/>
      <rect x="67" y="155" width="26" height="5" fill="#f0d8d1"/>
      <rect x="75" y="165" width="10" height="5" fill="#f0d8d1"/>
      <rect x="53" y="181" width="54" height="4" fill="#f0d8d1"/>
    `;
  }

  // スカート
  let bottoms = "";
  const bottomColor = c.bottomColor || "#803e50";

  if (c.bottoms === "pleated") {
    bottoms = `
      <path d="M60 180 L100 180 L110 207 L50 207 Z"
        fill="${bottomColor}"/>
      <path d="M60 180 L65 207 M70 180 L73 207 M80 180 L80 207 M90 180 L87 207 M100 180 L95 207"
        stroke="#ffffff" stroke-width="2" opacity=".3"/>
    `;
  } else if (c.bottoms === "flare") {
    bottoms = `
      <path d="M60 180 L100 180 L116 207 L44 207 Z"
        fill="${bottomColor}"/>
    `;
  } else if (c.bottoms === "tight") {
    bottoms = `
      <path d="M60 180 L100 180 L103 207 L57 207 Z"
        fill="${bottomColor}"/>
    `;
  } else if (c.bottoms === "long") {
    bottoms = `
      <path d="M60 180 L100 180 L110 217 L50 217 Z"
        fill="${bottomColor}"/>
    `;
  } else if (c.bottoms === "check") {
    bottoms = `
      <path d="M60 180 L100 180 L110 207 L50 207 Z"
        fill="${bottomColor}"/>
      <path d="M65 183 V205 M78 183 V205 M91 183 V205 M55 192 H105 M52 200 H108"
        stroke="#f5eee6" stroke-width="2" opacity=".65"/>
    `;
  }

  // 袖
  const sleeves = `
    <path d="M49 139 L58 142 L55 176 L43 180 L43 151 Z"
      fill="${c.clothesColor}"/>
    <path d="M111 139 L102 142 L105 176 L117 180 L117 151 Z"
      fill="${c.clothesColor}"/>

    <rect x="43" y="176" width="12" height="5"
      fill="${c.clothesColor}"/>
    <rect x="105" y="176" width="12" height="5"
      fill="${c.clothesColor}"/>

    <rect x="47" y="146" width="3" height="25"
      fill="#ffffff" opacity=".15"/>
    <rect x="110" y="146" width="3" height="25"
      fill="#000000" opacity=".08"/>
  `;
// 靴
  let shoes = "";

  if (c.shoes === "loafer") {
    shoes = `<rect x="51" y="208" width="23" height="9" fill="#49343a"/>
      <rect x="87" y="208" width="23" height="9" fill="#49343a"/>
      <rect x="55" y="207" width="14" height="3" fill="#b48a65"/>
      <rect x="91" y="207" width="14" height="3" fill="#b48a65"/>
    `;
  } else if (c.shoes === "pumps") {
    shoes = `
      <rect x="51" y="208" width="23" height="8" fill="#803e50"/>
      <rect x="87" y="208" width="23" height="8" fill="#803e50"/>
      <rect x="51" y="203" width="6" height="6" fill="#5c2a38"/>
      <rect x="104" y="203" width="6" height="6" fill="#5c2a38"/>
      <rect x="57" y="206" width="12" height="3" fill="#f3e5d5"/>
      <rect x="92" y="206" width="12" height="3" fill="#f3e5d5"/>
    `;
  } else if (c.shoes === "sneakers") {
    shoes = `
      <rect x="50" y="204" width="25" height="9" fill="#f5eee6"/>
      <rect x="87" y="204" width="25" height="9" fill="#f5eee6"/>
      <rect x="50" y="213" width="26" height="4" fill="#cbb69b"/>
      <rect x="86" y="213" width="26" height="4" fill="#cbb69b"/>
      <rect x="54" y="206" width="16" height="3" fill="#718493"/>
      <rect x="91" y="206" width="16" height="3" fill="#718493"/>
      <rect x="58" y="204" width="8" height="3" fill="#ffffff"/>
      <rect x="95" y="204" width="8" height="3" fill="#ffffff"/>
    `;
  } else if (c.shoes === "sandals") {
    shoes = `
      <rect x="50" y="213" width="25" height="4" fill="#b48a65"/>
      <rect x="87" y="213" width="25" height="4" fill="#b48a65"/>
      <rect x="53" y="207" width="18" height="3" fill="#79503b"/>
      <rect x="90" y="207" width="18" height="3" fill="#79503b"/>
      <rect x="61" y="207" width="3" height="6" fill="#79503b"/>
      <rect x="98" y="207" width="3" height="6" fill="#79503b"/>
    `;
  } else {
    // boots（デフォルト）
    shoes = `
      <rect x="49" y="197" width="25" height="20" fill="#49343a"/>
      <rect x="87" y="197" width="25" height="20" fill="#49343a"/>
      <rect x="48" y="212" width="28" height="5" fill="#b48a65"/>
      <rect x="86" y="212" width="28" height="5" fill="#b48a65"/>
    `;
  }

// 頭のアクセサリー
  let headAccessory = "";

  if (c.headAccessory === "hat") {
    headAccessory = `
      <rect x="48" y="25" width="64" height="12" fill="#803e50"/>
      <rect x="40" y="36" width="80" height="6" fill="#803e50"/>
      <rect x="74" y="26" width="12" height="8" fill="#d8b77b"/>
    `;
  } else if (c.headAccessory === "headdress") {
    headAccessory = `
      <rect x="48" y="32" width="64" height="8" fill="#f3e5d5"/>
      <rect x="65" y="23" width="12" height="10" fill="#803e50"/>
      <rect x="83" y="23" width="12" height="10" fill="#803e50"/>
    `;
  } else if (c.headAccessory === "headband") {
    headAccessory = `
      <rect x="49" y="36" width="62" height="6" fill="#b76c7d"/>
      <rect x="52" y="38" width="56" height="2" fill="#f5eee6" opacity=".5"/>
    `;
  } else if (c.headAccessory === "flower") {
    headAccessory = `
      <rect x="100" y="34" width="14" height="14" fill="#cf829b"/>
      <rect x="104" y="30" width="6" height="6" fill="#e99a9d"/>
      <rect x="104" y="42" width="6" height="6" fill="#e99a9d"/>
      <rect x="97" y="36" width="6" height="6" fill="#e99a9d"/>
      <rect x="111" y="36" width="6" height="6" fill="#e99a9d"/>
      <rect x="104" y="36" width="6" height="6" fill="#d8b77b"/>
    `;
  } else if (c.headAccessory === "hairpin") {
    headAccessory = `
      <rect x="53" y="47" width="14" height="4" fill="#d5b46e"/>
      <rect x="56" y="45" width="4" height="4" fill="#cf829b"/>
    `;
  } else if (c.headAccessory === "catears") {
    headAccessory = `
      <path d="M48 40 L52 20 L66 36 Z" fill="${c.hairColor}"/>
      <path d="M112 40 L108 20 L94 36 Z" fill="${c.hairColor}"/>
      <path d="M51 37 L54 25 L62 35 Z" fill="#cf829b"/>
      <path d="M109 37 L106 25 L98 35 Z" fill="#cf829b"/>
    `;
  }

 // 小物
  let accessory = "";

  if (c.accessory === "ribbon") {
    accessory = `
      <rect x="105" y="48" width="12" height="10" fill="#bd657d"/>
      <rect x="117" y="43" width="9" height="9" fill="#bd657d"/>
      <rect x="117" y="55" width="9" height="9" fill="#bd657d"/>
    `;
  } else if (c.accessory === "necklace") {
    accessory = `
      <rect x="70" y="137" width="20" height="5" fill="#d5b46e"/>
      <rect x="77" y="142" width="7" height="8" fill="#d5b46e"/>
    `;
  } else if (c.accessory === "choker") {
    accessory = `
      <rect x="70" y="129" width="20" height="5" fill="#383039"/>
      <rect x="78" y="134" width="4" height="4" fill="#d5b46e"/>
    `;
  } else if (c.accessory === "earrings") {
    accessory = `
      <rect x="43" y="94" width="4" height="7" fill="#d5b46e"/>
      <rect x="113" y="94" width="4" height="7" fill="#d5b46e"/>
      <rect x="43" y="101" width="4" height="3" fill="#cf829b"/>
      <rect x="113" y="101" width="4" height="3" fill="#cf829b"/>
    `;
  } else if (c.accessory === "glasses") {
    accessory = `
      <rect x="55" y="76" width="22" height="16" fill="none" stroke="#49302a" stroke-width="2"/>
      <rect x="83" y="76" width="22" height="16" fill="none" stroke="#49302a" stroke-width="2"/>
      <rect x="77" y="82" width="6" height="3" fill="#49302a"/>
      <rect x="57" y="78" width="6" height="3" fill="#ffffff" opacity=".6"/>
      <rect x="85" y="78" width="6" height="3" fill="#ffffff" opacity=".6"/>
    `;
  } else if (c.accessory === "eyepatch") {
    accessory = `
      <rect x="56" y="76" width="20" height="16" fill="#383039"/>
      <path d="M48 72 L76 92 M76 72 L48 92" stroke="#383039" stroke-width="2"/>
      <path d="M76 80 L112 72" stroke="#383039" stroke-width="2"/>
    `;
  }

    // 頬・そばかす
  const other =
    c.other === "blush"
      ? `<rect x="48" y="98" width="12" height="5" fill="#e99a9a"/>
         <rect x="100" y="98" width="12" height="5" fill="#e99a9a"/>`
    : c.other === "freckles"
      ? `<rect x="53" y="99" width="3" height="3" fill="#9b6552"/>
         <rect x="60" y="102" width="3" height="3" fill="#9b6552"/>
         <rect x="98" y="99" width="3" height="3" fill="#9b6552"/>
         <rect x="105" y="102" width="3" height="3" fill="#9b6552"/>`
      : "";

  preview.innerHTML = `
    <div class="pixel-character">
      <svg viewBox="0 0 160 230"
        width="220" height="320"
        xmlns="http://www.w3.org/2000/svg"
        shape-rendering="crispEdges">

        <!-- 髪の後ろ -->
        ${hair}
<!-- 首と身体 -->
        <rect x="70" y="120" width="20" height="25" fill="${c.skin}"/>

        ${c.appearanceType === "boy"
          ? `<rect x="50" y="135" width="60" height="55" fill="${c.skin}"/>`
          : c.appearanceType === "androgynous"
          ? `<rect x="53" y="135" width="54" height="55" fill="${c.skin}"/>`
          : `<rect x="55" y="135" width="50" height="55" fill="${c.skin}"/>`
        }

        <!-- 腕 -->
        <rect x="43" y="145" width="12" height="37" fill="${c.skin}"/>
        <rect x="105" y="145" width="12" height="37" fill="${c.skin}"/>
        <rect x="43" y="177" width="12" height="9" fill="${c.skin}"/>
        <rect x="105" y="177" width="12" height="9" fill="${c.skin}"/>

        <!-- 服 -->
        ${clothes}
        ${sleeves}

        <!-- 足 -->
        ${c.appearanceType === "boy"               ? `
            <rect x="59" y="187" width="18" height="20" fill="${c.skin}"/>
            <rect x="83" y="187" width="18" height="20" fill="${c.skin}"/>
          `
          : `
            <rect x="61" y="187" width="15" height="20" fill="${c.skin}"/>
            <rect x="84" y="187" width="15" height="20" fill="${c.skin}"/>
          `
        }
        <!-- スカート -->
        ${bottoms}
        <!-- 靴 -->
        ${shoes}

        <!-- 顔 -->
        <rect x="48" y="53" width="64" height="68" fill="${c.skin}"/>
        <rect x="42" y="70" width="6" height="24" fill="${c.skin}"/>
        <rect x="112" y="70" width="6" height="24" fill="${c.skin}"/>

        <!-- 髪の前 -->
        ${bangs}

<!-- 顔のパーツ -->
${eyes}

${c.expression === "wink" ? `
  <!-- 片目を肌色で隠す -->
  <rect x="84" y="76" width="21" height="18" fill="${c.skin}"/>
  <!-- 閉じた目 -->
  <path d="M85 86 L90 82 L96 86 L102 82"
    fill="none" stroke="${eyeColor}" stroke-width="3"/>
` : ""}

${mouth}
${other}

        <!-- 髪のハイライト -->
        <rect x="50" y="38" width="5" height="18" fill="#ffffff" opacity=".25"/>
        <rect x="62" y="33" width="5" height="10" fill="#ffffff" opacity=".2"/>
        <rect x="104" y="54" width="4" height="18" fill="#ffffff" opacity=".18"/>

        <!-- 服の細部 -->
        <rect x="60" y="145" width="4" height="34" fill="#ffffff" opacity=".15"/>
        <rect x="96" y="145" width="4" height="34" fill="#000000" opacity=".1"/>

        <!-- 頭の装飾 -->
        ${headAccessory}
        ${accessory}

        <!-- 仕上げの小さなハイライト -->
        <rect x="65" y="75" width="4" height="4" fill="#ffffff"/>
        <rect x="100" y="75" width="4" height="4" fill="#ffffff"/>

      </svg>

      <p class="character-display-name">
        ${escapeHTML($("characterName").value || c.name || "YOUR CHARACTER")}
      </p>
    </div>
  `;
const homePreview = $("homeCharacter");
  if (homePreview) {
    homePreview.innerHTML = preview.innerHTML;
  }
}

   // パーツを選択したとき
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-character-property]");
    if (!button) return;

    const property = button.dataset.characterProperty;
    character[property] = button.dataset.characterValue;

    renderCharacterOptions();
    renderCharacterPreview();
  });

  // タブ切り替え
  document.querySelectorAll(".character-tab").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".character-tab").forEach(tab =>
        tab.classList.remove("active")
      );

      document.querySelectorAll(".character-part").forEach(part =>
        part.hidden = true
      );

      button.classList.add("active");
      const part = $("part-" + button.dataset.part);
      if (part) part.hidden = false;
    });
  });

  // 名前の表示
  $("characterName").addEventListener("input", () => {
    renderCharacterPreview();
  });

  // ランダム作成
  $("randomCharacter").addEventListener("click", () => {
    Object.entries(characterParts).forEach(([group, categories]) => {
      Object.entries(categories).forEach(([category, options]) => {
        const propertyMap = {
          skin: "skin", body: "body",
          style: group === "hair" ? "hairStyle" : "clothes",
          color: group === "hair" ? "hairColor" :
                 group === "face" ? "eyeColor" : "clothesColor",
          bangs: "bangs", eyes: "eyes",
          eyeColor: "eyeColor", expression: "expression",
          shoes: "shoes", accessory: "accessory",
          headAccessory: "headAccessory", other: "other"
        };

        const property = propertyMap[category];
        if (!property) return;

        const option = options[Math.floor(Math.random() * options.length)];
        character[property] = option.color || option.value;
      });
    });

    renderCharacterOptions();
    renderCharacterPreview();
  });

  // リセット
  $("resetCharacter").addEventListener("click", () => {
    character = { ...defaultCharacter };
    $("characterName").value = "";
    renderCharacterOptions();
    renderCharacterPreview();
  });

  // 保存
  $("saveCharacter").addEventListener("click", () => {
    character.name = $("characterName").value.trim();
    localStorage.setItem("cottageCharacter", JSON.stringify(character));
    renderCharacterPreview();
    alert("キャラクターを保存したよ！");
  });

  // 保存済みデータを読み込む

// 見た目タイプの初期設定
character.appearanceType = character.appearanceType || "girl";

// 見た目タイプのボタン切り替え
document.querySelectorAll("[data-appearance]").forEach(button => {
  button.addEventListener("click", () => {
    character.appearanceType = button.dataset.appearance;

    document.querySelectorAll("[data-appearance]").forEach(item => {
      item.classList.toggle("selected", item === button);
    });

    renderCharacterPreview();
  });
});

// 現在選択されているボタンを表示
document.querySelectorAll("[data-appearance]").forEach(button => {
  button.classList.toggle(
    "selected",
    button.dataset.appearance === character.appearanceType
  );
});

  $("characterName").value = character.name || "";
  renderCharacterOptions();
  renderCharacterPreview();


  // ページ切り替え
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".page").forEach(page =>
        page.classList.remove("active")
      );

      document.querySelectorAll("[data-page]").forEach(item =>
        item.classList.remove("active")
      );

      const page = $(button.dataset.page);
      if (page) page.classList.add("active");

      button.classList.add("active");
      renderAll();
renderCharacterPreview();
    });
  });


renderAll();


// 初回起動チュートリアル
const tutorialDone = localStorage.getItem("cottageTutorialDone");
const tutorialScreen = document.getElementById("tutorialScreen");

// 初回だけ歓迎画面を表示
if (!tutorialDone && tutorialScreen) {
  tutorialScreen.hidden = false;
  document.getElementById("tutorialStep1").hidden = false;
  document.getElementById("tutorialStep3").hidden = true;
}

// STEP 1 → STEP 2（キャラクター作成）
document.getElementById("startTutorial")?.addEventListener("click", () => {
  const step1 = document.getElementById("tutorialStep1");

  step1.classList.add("fade-out");

  setTimeout(() => {
    step1.hidden = true;
    step1.classList.remove("fade-out");

    // チュートリアル画面をいったん完全に隠す
    tutorialScreen.hidden = true;

    document.querySelectorAll(".page").forEach(page => {
      page.classList.remove("active");
    });

    document.getElementById("character").classList.add("active");
  }, 700);
});

// STEP 2 → STEP 3
function finishCharacterTutorial() {
  document.getElementById("character").classList.remove("active");

  tutorialScreen.hidden = false;
  tutorialScreen.classList.remove("tutorial-fade-out");

  document.getElementById("tutorialStep1").hidden = true;
  document.getElementById("tutorialStep3").hidden = false;
  document.getElementById("tutorialStep3").classList.add("fade-in");

  setTimeout(() => {
    document.getElementById("tutorialStep3").classList.remove("fade-in");
  }, 700);
}

// キャラクター保存ボタン
$("saveCharacter").addEventListener("click", () => {
  if (!tutorialDone && tutorialScreen && tutorialScreen.hidden) {
    finishCharacterTutorial();
  }
});
// STEP 3 → HOME
document.getElementById("enterHome")?.addEventListener("click", () => {
  tutorialScreen.classList.add("tutorial-fade-out");

  setTimeout(() => {
    tutorialScreen.hidden = true;
    tutorialScreen.classList.remove("tutorial-fade-out");

    document.querySelectorAll(".page").forEach(page => {
      page.classList.remove("active");
    });

    document.getElementById("home").classList.add("active");

    document.querySelectorAll(".menu-item").forEach(button => {
      button.classList.toggle("active", button.dataset.page === "home");
    });

    localStorage.setItem("cottageTutorialDone", "true");
  }, 700);

// HTMLになくても自動で作る吹き出し要素を取得する関数
function getOrCreateSpeech() {
  let speech = document.getElementById("homeSpeech");
  if (!speech) {
    const homeChar = document.getElementById("homeCharacter");
    if (!homeChar) return null;
    speech = document.createElement("div");
    speech.id = "homeSpeech";
    speech.className = "pixel-speech";
    homeChar.prepend(speech);
  }
  // 初期状態は隠しておく
  if (!speech.dataset.initialized) {
    speech.dataset.initialized = "true";
    speech.style.display = "none";
  }
  return speech;
}

// 取得した天気と気温を覚えておく変数
let cachedWeatherText = "";
let cachedTemp = null;
let speechHideTimer = null;

// 時間帯（朝・昼・夜）に合わせたセリフを返す関数
function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) {
    return "おはよう！今日もゆっくり始めようね☀";
  } else if (hour >= 11 && hour < 17) {
    return "こんにちは！ちょっと一息つかない？☕";
  } else if (hour >= 17 && hour < 23) {
    return "こんばんは！今日もおつかれさま🌙";
  } else {
    return "もうこんな時間…そろそろ休もうね💤";
  }
}

// 気温に合わせたセリフを返す関数
function getTempComment(temp) {
  if (temp === null) return "今日もいい日になりますように！";
  if (temp <= 8) {
    return "外はすごく寒いね…あったかい飲み物いれようか？🧣";
  } else if (temp <= 15) {
    return "ちょっと肌寒いね、羽織るものがあるといいかも！";
  } else if (temp <= 25) {
    return "過ごしやすい気温で気持ちいいね〜🍃";
  } else if (temp <= 30) {
    return "ちょっと暑くなってきたね、水分とってね！🥤";
  } else {
    return "真夏みたいに暑いね…無理しないで涼しくしてね💦";
  }
}

// 裏側で天気・気温を取得しておく（画面にはまだ出さない）
async function fetchRealWeather() {
  getOrCreateSpeech();

  const getCoords = () =>
    new Promise(resolve => {
      if (!navigator.geolocation) {
        resolve({ lat: 35.6895, lon: 139.6917 });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        pos => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        () => resolve({ lat: 35.6895, lon: 139.6917 }),
        { timeout: 4000 }
      );
    });

  try {
    const { lat, lon } = await getCoords();
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Asia%2FTokyo`;
    const res = await fetch(url);
    const data = await res.json();

    const temp = Math.round(data.current.temperature_2m * 10) / 10;
    const code = data.current.weather_code;
    cachedTemp = temp;

    let weatherLabel = "晴れ ☀";
    if (code === 0) weatherLabel = "快晴 ☀";
    else if (code >= 1 && code <= 3) weatherLabel = "晴れ時々くもり ⛅";
    else if (code >= 45 && code <= 48) weatherLabel = "霧 🌫";
    else if (code >= 51 && code <= 67) weatherLabel = "雨 ☔";
    else if (code >= 71 && code <= 77) weatherLabel = "雪 ❄";
    else if (code >= 80 && code <= 82) weatherLabel = "にわか雨 🌦";
    else if (code >= 95) weatherLabel = "かみなり ⚡";

    cachedWeatherText = `今日は${weatherLabel}、${temp}℃だよ！`;
  } catch (e) {
    cachedWeatherText = "お天気がうまく見れなかったみたい…";
  }
}

function showSpeechForDuration(text, durationMs = 5000) {
  const speech = getOrCreateSpeech();
  if (!speech) return;

  speech.textContent = text;
  speech.style.display = "";

  if (speechHideTimer) {
    clearTimeout(speechHideTimer);
  }

  speechHideTimer = setTimeout(() => {
    speech.style.display = "none";
  }, durationMs);
}

function handleHomeCharacterClick() {
  const speech = getOrCreateSpeech();
  if (!speech) return;

  const lines = [
    cachedWeatherText || "お空を見てるよ…もうちょっと待ってね！",
    getTimeGreeting(),
    getTempComment(cachedTemp),
    "コテージでゆっくりしていってね♡",
    "今日の予定もチェックする？"
  ];

  const currentText = speech.style.display === "none" ? "" : speech.textContent;
  const otherLines = lines.filter(line => line !== currentText);
  const nextLine =
    otherLines[Math.floor(Math.random() * otherLines.length)];

  // 表示する秒数（5000 = 5秒）はここを変更
  showSpeechForDuration(nextLine, 5000);
}
function initHomeSpeech() {
  fetchRealWeather();
  const homeChar = document.getElementById("homeCharacter");
  if (!homeChar) return;

  homeChar.style.cursor = "pointer";
  homeChar.style.pointerEvents = "auto";

  if (!homeChar.dataset.speechBound) {
    homeChar.dataset.speechBound = "true";
    homeChar.addEventListener("click", event => {
      event.stopPropagation();
      handleHomeCharacterClick();
    });
  }
}

(() => {
  let timer = null;
  let cachedWeather = "";
  let cachedTemp = null;

  let box = document.getElementById("homeSpeech");
  if (!box) {
    box = document.createElement("div");
    box.id = "homeSpeech";
    document.body.appendChild(box);
  }

  async function loadWeather() {
    try {
      const url =
        "https://api.open-meteo.com/v1/forecast?latitude=35.6895&longitude=139.6917&current=temperature_2m,weather_code&timezone=Asia%2FTokyo";
      const res = await fetch(url);
      const data = await res.json();
      cachedTemp = Math.round(data.current.temperature_2m * 10) / 10;
      const code = data.current.weather_code;
      const label =
        code === 0 ? "快晴 ☀" :
        code <= 3 ? "晴れ時々くもり ⛅" :
        code <= 67 ? "雨 ☔" :
        code <= 77 ? "雪 ❄" : "くもり ☁";
      cachedWeather = `今日は${label}、${cachedTemp}℃だよ！`;
    } catch {
      cachedWeather = "";
    }
  }

  function makeLine() {
    const hour = new Date().getHours();
    const timeLine =
      hour >= 5 && hour < 11 ? "おはよう！今日もゆっくり始めようね☀" :
      hour >= 11 && hour < 17 ? "こんにちは！ちょっと一息つかない？☕" :
      hour >= 17 && hour < 23 ? "こんばんは！今日もおつかれさま🌙" :
      "もうこんな時間…そろそろ休もうね💤";

    const tempLine =
      cachedTemp === null ? "今日もいい日になりますように！" :
      cachedTemp <= 8 ? "外はすごく寒いね…あったかい飲み物いれようか？🧣" :
      cachedTemp <= 15 ? "ちょっと肌寒いね、羽織るものがあるといいかも！" :
      cachedTemp <= 25 ? "過ごしやすい気温で気持ちいいね〜🍃" :
      "暑くなってきたね、水分とってね！🥤";

    const lines = [cachedWeather, timeLine, tempLine].filter(Boolean);
    return lines[Math.floor(Math.random() * lines.length)];
  }

  function showBubble(text, x, y) {
    box.textContent = text;
    box.style.cssText = `
      position: fixed;
      left: ${Math.max(12, Math.min(window.innerWidth - 260, x - 120))}px;
      top: ${Math.max(12, y - 56)}px;
      width: 240px;
      z-index: 999999;
      padding: 8px 12px;
      background: #fffdf8;
      color: #2e241e;
      border: 3px solid #2e241e;
      box-shadow: 0 3px 0 #2e241e;
      font-size: 13px;
      font-weight: bold;
      line-height: 1.45;
      text-align: center;
      pointer-events: none;
      display: block;
    `;
    clearTimeout(timer);
    timer = setTimeout(() => {
      box.style.display = "none";
    }, 5000);
  }

  loadWeather();

  document.addEventListener("click", (e) => {
    const room = document.querySelector(".pixel-room");
    if (!room) return;
    const r = room.getBoundingClientRect();

    const charLeft = r.left + r.width * 0.25;
    const charRight = r.left + r.width * 0.55;
    const charTop = r.top + r.height * 0.35;
    const charBottom = r.top + r.height * 0.95;

    if (e.clientX >= charLeft && e.clientX <= charRight && e.clientY >= charTop && e.clientY <= charBottom) {
      showBubble(makeLine(), e.clientX, charTop);
    }
  }, true);
})();

});

});





