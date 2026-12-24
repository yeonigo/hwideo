const token = process.env.NOTION_TOKEN;
const dataSourceId = process.env.NOTION_DATA_SOURCE_ID;
if (!token || !dataSourceId) throw new Error("Missing NOTION_TOKEN or NOTION_DATA_SOURCE_ID");

const apiVersion = "2025-09-03";
const headers = {
  Authorization: `Bearer ${token}`,
  "Notion-Version": apiVersion,
  "Content-Type": "application/json",
};

async function notion(path, options = {}) {
  const response = await fetch(`https://api.notion.com/v1/${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Notion API ${response.status}: ${body}`);
  }
  return response.json();
}

function plain(items = []) {
  return items.map((item) => item.plain_text || item.text?.content || "").join("");
}
function propText(prop) {
  if (!prop) return "";
  if (prop.type === "title") return plain(prop.title);
  if (prop.type === "rich_text") return plain(prop.rich_text);
  if (prop.type === "select") return prop.select?.name || "";
  if (prop.type === "status") return prop.status?.name || "";
  if (prop.type === "multi_select") return (prop.multi_select || []).map(x => x.name).join(" · ");
  if (prop.type === "url") return prop.url || "";
  if (prop.type === "number") return prop.number ?? "";
  if (prop.type === "date") return prop.date?.start || "";
  if (prop.type === "checkbox") return prop.checkbox ? "true" : "";
  if (prop.type === "formula") return propText(prop.formula?.[prop.formula?.type]);
  if (prop.type === "rollup") {
    const value = prop.rollup?.[prop.rollup?.type];
    if (Array.isArray(value)) return value.map(propText).filter(Boolean).join(" · ");
    return propText(value);
  }
  if (prop.type === "files") {
    const file = prop.files?.[0];
    return file?.external?.url || file?.file?.url || "";
  }
  return "";
}
function findProp(properties, names) {
  for (const name of names) if (properties[name]) return properties[name];
  const normalized = Object.fromEntries(Object.entries(properties).map(([key, value]) => [key.trim().toLowerCase(), value]));
  for (const name of names) if (normalized[name.trim().toLowerCase()]) return normalized[name.trim().toLowerCase()];
  return null;
}
function propRating(prop) {
  if (!prop) return 0;
  if (prop.type === "number") return Number(prop.number) || 0;
  let value = "";
  if (prop.type === "select") value = prop.select?.name || "";
  else if (prop.type === "status") value = prop.status?.name || "";
  else if (prop.type === "multi_select") value = (prop.multi_select || []).map(x => x.name).join(" ");
  else if (prop.type === "rich_text") value = plain(prop.rich_text);
  else if (prop.type === "title") value = plain(prop.title);
  else if (prop.type === "formula") value = propText(prop.formula?.[prop.formula?.type]);
  else if (prop.type === "rollup") {
    const v = prop.rollup?.[prop.rollup?.type];
    value = Array.isArray(v) ? v.map(propText).join(" ") : propText(v);
  }
  const text = String(value).trim();
  const numeric = Number(text);
  if (text && Number.isFinite(numeric)) return numeric;
  const fullStars = (text.match(/[★⭐]/gu) || []).length;
  const hollowStars = (text.match(/[☆]/gu) || []).length;
  const halfStars = (text.match(/[½⯪]/gu) || []).length;
  return Math.min(5, fullStars + (hollowStars + halfStars) * 0.5);
}
function blockText(block) {
  if (block.type === "divider") return "\uE000HWIDEO_DIVIDER\uE001";
  const data = block[block.type];
  if (!data) return "";
  if (data.rich_text) return plain(data.rich_text);
  if (data.title) return plain(data.title);
  if (data.caption) return plain(data.caption);
  if (block.type === "child_page") return data.title || "";
  return "";
}
async function getBlockChildren(blockId) {
  const blocks = [];
  let cursor;
  do {
    const query = new URLSearchParams({ page_size: "100" });
    if (cursor) query.set("start_cursor", cursor);
    const result = await notion(`blocks/${blockId}/children?${query}`);
    blocks.push(...(result.results || []));
    cursor = result.has_more ? result.next_cursor : null;
  } while (cursor);
  return blocks;
}
async function getPageText(pageId) {
  const lines = [];
  const blocks = await getBlockChildren(pageId);
  for (const block of blocks) {
    if (block.type === "table") {
      const tableRows = await getBlockChildren(block.id);
      const rows = tableRows
        .filter(row => row.type === "table_row")
        .map(row => (row.table_row.cells || []).map(cell => plain(cell)));
      if (rows.length) {
        lines.push("\uE002HWIDEO_TABLE_START\uE003" + JSON.stringify({
          rows,
          hasColumnHeader: Boolean(block.table?.has_column_header)
        }) + "\uE002HWIDEO_TABLE_END\uE003");
      }
      continue;
    }
    const value = blockText(block);
    if (value) lines.push(value);
    if (block.has_children) {
      const nested = await getPageText(block.id);
      if (nested) lines.push(nested);
    }
  }
  return lines.join("\n");
}

const pages = [];
let cursor;
do {
  const result = await notion(`data_sources/${dataSourceId}/query`, {
    method: "POST",
    body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
  });
  pages.push(...(result.results || []));
  cursor = result.has_more ? result.next_cursor : null;
} while (cursor);

const records = await Promise.all(pages.map(async (page) => {
  const p = page.properties || {};
  const title = propText(p["제목"]) || propText(Object.values(p).find(x => x.type === "title"));
  const kind = propText(p["구분"]);
  const genre = propText(p["장르"]);
  const year = Number(propText(p["공개 연도"])) || "";
  const status = propText(p["감상 상태"]);
  const rating = propRating(findProp(p, ["별점", "평점", "rating", "별점 (5점)", "평가"]));
  const poster = propText(p["포스터"]) || propText(p["포스터 URL"]);
  const note = propText(p["한 줄 평"]);
  const date = propText(p["감상 날짜"]) || (year ? String(year) : "MY COLLECTION");
  const body = await getPageText(page.id);
  return {
    title, kind, genre, year, status, rating, poster, note,
    date: String(date).slice(0, 10),
    dateWatched: propText(p["감상 날짜"]) ? String(propText(p["감상 날짜"])).slice(0, 10) : "",
    longNote: body,
    country: propText(findProp(p, ["국가", "제작 국가", "country"])),
    director: propText(findProp(p, ["감독", "연출", "director"])),
    writer: propText(findProp(p, ["극본", "작가", "writer"])),
    url: page.url,
  };
})).then(items => items.filter(item => item.title));

const output = `// 자동 생성 파일입니다. 직접 수정하지 마세요.\nwindow.VHS_DATA=${JSON.stringify(records, null, 2)};\n`;
await (await import("node:fs/promises")).writeFile("data.js", output, "utf8");
console.log(`Synced ${records.length} Notion pages to data.js`);
