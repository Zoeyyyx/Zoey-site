import {catalog} from './catalog.js';
import { initAdminNavigation, uploadControls } from "../components/admin-nav.js";
import { requireAdminSession, signOutCurrentUser } from "../lib/auth.js";
import { escapeHtml, formatDate, formatDateTime, plainTextExcerpt } from "../lib/utils.js";

export async function bootstrapAdminPage() {
  // A failed bootstrap must never submit private form values via a native GET.
  document.addEventListener("submit",event=>{
    if(event.target.method!=="dialog")event.preventDefault();
  },true);
  initAdminNavigation();
  uploadControls();
  bindSignOut();
  let session;
  try {
    session = await requireAdminSession({ loginPath: "login.html" });
  } catch (error) {
    setAdminNotice("登录状态核验失败，请检查网络后刷新。"+error.message, "error");
    return null;
  }

  const userNode = document.querySelector("#adminUserEmail");
  if (userNode && session?.user?.email) {
    userNode.textContent = session.user.email;
  }

  if(session?.user)catalog(session.user);
  return session;
}

export function bindSignOut() {
  const signOutButton = document.querySelector("#adminSignOut");
  if (!signOutButton) {
    return;
  }

  signOutButton.addEventListener("click", async () => {
    await signOutCurrentUser();
    window.location.href = "login.html";
  });
}

export function setAdminNotice(message, type = "info") {
  const notice = document.querySelector("#adminNotice");
  if (!notice) {
    return;
  }

  if (!message) {
    notice.hidden = true;
    notice.textContent = "";
    notice.className = "admin-notice";
    return;
  }

  if (type === "error") {
    if (/duplicate key|unique constraint/i.test(message)) message = "记录已存在，请检查链接名或刷新列表确认是否已保存。";
    else if (/JWT expired|invalid JWT|Auth session missing/i.test(message)) message = "登录已过期，请在新标签页重新登录，再回到本页重试。";
    else if (/failed to fetch|networkerror|load failed/i.test(message)) message = "连接失败，请检查网络并核对保存结果后再重试。";
    else if (/row.level security|permission denied/i.test(message)) message = "操作被拒绝，请核对管理员登录状态与对应表的权限。";
  }
  notice.hidden = false;
  notice.textContent = message;
  notice.className = `admin-notice is-${type}`;
}

export function renderAdminList(root, items, activeId, renderMeta) {
  if (!root) {
    return;
  }

  if (!items.length) {
    root.innerHTML = '<p class="admin-empty">暂无内容</p>';
    return;
  }

  root.innerHTML = items
    .map((item) => `
      <button class="admin-record-item${item.id === activeId ? " is-active" : ""}" type="button" data-record-id="${escapeHtml(item.id)}" aria-pressed="${item.id === activeId ? "true" : "false"}">
        <strong>${escapeHtml(item.title || item.slug || "未命名内容")}</strong>
        <span>${escapeHtml(renderMeta(item))}</span>
        <small class="${item.is_published ? "live" : ""}" title="${item.is_published ? "已发布" : "草稿"}">${item.is_published ? "已发布" : "草稿"}</small>
      </button>
    `)
    .join("");
}

export function defaultMeta(item) {
  return item.publish_date ? formatDate(item.publish_date) : formatDateTime(item.created_at);
}

export function textPreview(value) {
  return plainTextExcerpt(value || "", 80);
}

// Avoid concurrent writes or switching the active record during a save.
export function guardSave(form, save) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (form.getAttribute("aria-busy")==="true") return;
    const locked = [...document.querySelectorAll("button,input,select,textarea")].filter(el=>!el.disabled);
    form.setAttribute("aria-busy","true");
    locked.forEach(el=>el.disabled=true);
    try { await save(event); }
    catch(error) { setAdminNotice(error.message || "保存失败，请重试。","error"); }
    finally {
      form.removeAttribute("aria-busy");
      locked.forEach(el=>el.disabled=false);
    }
  });
}
