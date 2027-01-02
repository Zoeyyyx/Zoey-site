// V3 artwork from the supplied preview. Replace an entry's icon independently.
const entries = [
  { key: "notes", ink: "var(--brand)", href: "notes.html", label: "碎碎念",
    icon: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 36 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path d="M6 1H26Q30 1 30 5V27Q30 31 26 31H6Q2 31 2 27V5Q2 1 6 1ZM9 10H23M9 16H23M9 22H18"/></svg>`,
    word: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 170 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path transform="translate(0)" d="M1 26V6Q1 -3 9 1L18 14V5Q18 -2 26 1Q29 2 29 6V26Q29 34 21 31L11 18V27Q11 34 3 31Q1 30 1 26Z"/><path transform="translate(34)" d="M15 0C34 -1 35 32 15 32C-5 33 -4 0 15 0ZM15 11C10 11 10 21 15 21C20 21 20 11 15 11Z"/><path transform="translate(68)" d="M9 11Q0 12 1 5Q1 0 7 0H23Q30 0 29 7Q29 12 21 11V26Q21 33 14 32Q9 32 9 26Z"/><path transform="translate(102)" d="M7 0H24Q32 5 24 9H13V12H22Q30 16 22 20H13V23H25Q33 29 24 32H7Q2 32 2 26V6Q2 0 7 0Z"/><path transform="translate(136)" d="M27 5Q30 13 20 10Q10 7 15 12C39 15 29 37 7 31Q-2 28 3 22Q6 20 13 23Q21 24 15 20C-9 16 3 -6 23 1Z"/></svg>` },
  { key: "visual", ink: "var(--brand)", href: "gallery.html", label: "视觉",
    icon: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 36 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path d="M5 7H9L12 3H20L23 7H27Q31 7 31 11V25Q31 29 27 29H5Q1 29 1 25V11Q1 7 5 7ZM23 18A7 7 0 1 1 9 18A7 7 0 1 1 23 18Z"/></svg>`,
    word: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 204 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path transform="translate(0)" d="M1 7Q-1 -2 10 1L15 17L20 2Q30 -3 29 6L22 28Q15 36 8 28Z"/><path transform="translate(34)" d="M5 6Q5 0 15 0Q25 0 25 6V26Q25 32 15 32Q5 32 5 26Z"/><path transform="translate(68)" d="M27 5Q30 13 20 10Q10 7 15 12C39 15 29 37 7 31Q-2 28 3 22Q6 20 13 23Q21 24 15 20C-9 16 3 -6 23 1Z"/><path transform="translate(102)" d="M1 6Q1 -2 9 1Q12 2 12 7V18Q15 26 18 18V6Q18 -2 26 1Q29 2 29 7V19C29 37 1 37 1 19Z"/><path transform="translate(136)" d="M1 25L8 5Q15 -5 22 5L29 26Q29 36 19 30L18 27H12Q3 37 1 29ZM13 19H17L15 13Z"/><path transform="translate(170)" d="M2 7Q2 -1 9 0Q15 0 15 7V21H24Q33 27 24 32H8Q2 32 2 26Z"/></svg>` },
  { key: "music", ink: "var(--brand)", href: "music.html", label: "音乐",
    icon: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 36 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path d="M12 25V7L30 2V21M12 13L30 8M12 25C12 17 0 21 1 27C2 34 12 31 12 25ZM30 21C30 14 18 17 19 24C20 30 30 27 30 21Z"/></svg>`,
    word: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 170 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path transform="translate(0)" d="M1 27L2 5Q2 -2 10 1L15 12L20 2Q27 -3 28 5L29 27Q29 34 21 31L20 21Q15 33 10 21L9 30Q1 35 1 27Z"/><path transform="translate(34)" d="M1 6Q1 -2 9 1Q12 2 12 7V18Q15 26 18 18V6Q18 -2 26 1Q29 2 29 7V19C29 37 1 37 1 19Z"/><path transform="translate(68)" d="M27 5Q30 13 20 10Q10 7 15 12C39 15 29 37 7 31Q-2 28 3 22Q6 20 13 23Q21 24 15 20C-9 16 3 -6 23 1Z"/><path transform="translate(102)" d="M5 6Q5 0 15 0Q25 0 25 6V26Q25 32 15 32Q5 32 5 26Z"/><path transform="translate(136)" d="M28 6Q30 13 21 11C11 6 9 25 20 21Q30 17 28 26C25 36 1 35 1 16C1 -3 24 -3 28 6Z"/></svg>` },
  { key: "writing", ink: "var(--brand)", href: "writing.html", label: "文章",
    icon: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 36 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path d="M2 30L4 21L23 2Q25 0 29 4Q32 7 30 9L11 28ZM4 21L11 28M19 6L26 13"/></svg>`,
    word: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 238 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path transform="translate(0)" d="M1 6Q0 -2 8 1L10 15L12 6Q15 0 18 6L20 15L22 2Q29 -3 29 6L26 27Q22 37 15 27Q8 37 4 27Z"/><path transform="translate(34)" d="M2 27V6Q2 0 8 0H17Q34 1 26 18L23 20Q34 31 23 32Q20 33 13 24V27Q12 36 2 30ZM13 9V15Q22 12 13 9Z"/><path transform="translate(68)" d="M5 6Q5 0 15 0Q25 0 25 6V26Q25 32 15 32Q5 32 5 26Z"/><path transform="translate(102)" d="M9 11Q0 12 1 5Q1 0 7 0H23Q30 0 29 7Q29 12 21 11V26Q21 33 14 32Q9 32 9 26Z"/><path transform="translate(136)" d="M5 6Q5 0 15 0Q25 0 25 6V26Q25 32 15 32Q5 32 5 26Z"/><path transform="translate(170)" d="M1 26V6Q1 -3 9 1L18 14V5Q18 -2 26 1Q29 2 29 6V26Q29 34 21 31L11 18V27Q11 34 3 31Q1 30 1 26Z"/><path transform="translate(204)" d="M28 7Q28 12 19 10C9 7 8 25 19 22V20Q11 15 20 14H26Q31 14 29 25Q27 32 15 32C-5 32 -5 0 16 0Q28 0 28 7Z"/></svg>` },
  { key: "explore", ink: "var(--brand)", href: "tools.html", label: "探索",
    icon: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 36 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path d="M24 2L18 8L24 14L30 8Q32 21 19 20L8 30Q2 33 2 25L13 13Q10 0 24 2Z"/></svg>`,
    word: `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-2 -2 238 36" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path transform="translate(0)" d="M7 0H24Q32 5 24 9H13V12H22Q30 16 22 20H13V23H25Q33 29 24 32H7Q2 32 2 26V6Q2 0 7 0Z"/><path transform="translate(34)" d="M3 8Q-2 1 7 0Q11 -1 15 7Q21 -3 27 1Q31 4 26 10L22 16L29 26Q31 32 23 32Q19 33 15 25Q9 35 3 31Q-1 28 3 23L8 16Z"/><path transform="translate(68)" d="M2 26V6Q2 0 9 0H17C35 0 34 24 17 23H14V27Q14 33 7 32Q2 32 2 26ZM13 9V15Q22 12 13 9Z"/><path transform="translate(102)" d="M2 7Q2 -1 9 0Q15 0 15 7V21H24Q33 27 24 32H8Q2 32 2 26Z"/><path transform="translate(136)" d="M15 0C34 -1 35 32 15 32C-5 33 -4 0 15 0ZM15 11C10 11 10 21 15 21C20 21 20 11 15 11Z"/><path transform="translate(170)" d="M2 27V6Q2 0 8 0H17Q34 1 26 18L23 20Q34 31 23 32Q20 33 13 24V27Q12 36 2 30ZM13 9V15Q22 12 13 9Z"/><path transform="translate(204)" d="M7 0H24Q32 5 24 9H13V12H22Q30 16 22 20H13V23H25Q33 29 24 32H7Q2 32 2 26V6Q2 0 7 0Z"/></svg>` },
];

export const homeNavMarkup = `
  <nav class="home-v3-nav" data-design-id="quick" aria-label="快速入口">
    ${entries.map(({key, ink, href, label, icon, word}) => `
      <div class="home-v3-nav__cell">
        <a data-icon-key="${key}" href="${href}" style="--ink:${ink}">
          ${icon}<span class="home-v3-nav__letters">${word}</span><span class="home-v3-nav__label">${label}</span>
        </a>
      </div>`).join("")}
  </nav>`;

export function bindHomeNav(nav, signal) {
  if (!nav || signal.aborted) return;
  const observer = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      target.parentElement.style.setProperty("--label-width", contentRect.width + "px");
    }
  });
  for (const label of nav.querySelectorAll(".home-v3-nav__label")) observer.observe(label);
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
}
