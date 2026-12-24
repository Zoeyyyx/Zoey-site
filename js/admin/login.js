import { getCurrentSession, isCurrentUserAdmin, signInWithPassword, signOutCurrentUser } from "../lib/auth.js";

const form = document.querySelector("#adminLoginForm");
const notice = document.querySelector("#loginNotice");

function setNotice(message) {
  if (notice) {
    notice.hidden = !message;
    notice.textContent = message || "";
  }
}

function getNextPath() {
  const next = new URL(location.href).searchParams.get("next");
  const root = new URL("./", location.href);
  if (next) {
    try {
      const target = new URL(next, root);
      if (target.origin === root.origin && target.pathname.startsWith(root.pathname)
          && /^(index|notes|posts|music|gallery)?(\.html)?$/.test(target.pathname.slice(root.pathname.length))) {
        return target.href;
      }
    } catch { /* Invalid deep link: use dashboard. */ }
  }
  return "index.html";
}

async function redirectIfAlreadyAuthed() {
  const session = await getCurrentSession().catch(() => null);
  if (!session) {
    return;
  }

  const isAdmin = await isCurrentUserAdmin();
  if (isAdmin) {
    window.location.href = getNextPath();
  }
}

async function initLoginPage() {


  if (!form) {
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if(form.dataset.busy)return;
    form.dataset.busy="1";
    setNotice("");

    const formData = new FormData(form);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    try {
      await signInWithPassword(email, password);
      const isAdmin = await isCurrentUserAdmin();

      if (!isAdmin) {
        await signOutCurrentUser();
        throw new Error("当前账号不是管理员账号。");
      }

      window.location.href = getNextPath();
    } catch (error) {
      setNotice(error.message || "登录失败，请检查邮箱和密码。");
    } finally { delete form.dataset.busy; }
  });
  try { await redirectIfAlreadyAuthed(); } catch { setNotice("登录核验失败，请检查网络后重试。"); }
}

initLoginPage();
