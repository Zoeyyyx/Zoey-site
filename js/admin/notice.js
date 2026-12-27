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
