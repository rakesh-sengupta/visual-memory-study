/* Data stay on this computer: a running copy in the browser, and a CSV file at the end. */
(function (root) {
  const COLUMNS = ["participant_id", "version", "simulated", "started_at", "seed", "task_order", "task_position", "task", "phase",
    "block", "trial", "display_id", "set_size", "delay_ms", "is_change", "change_index", "response", "key", "rt_ms", "correct",
    "memory_shown_ms", "delay_shown_ms", "refresh_hz", "window_width", "window_height", "pixel_ratio", "left_window", "items"];
  const PREFIX = "visual-memory-study:";

  function toCsv(rows) {
    const cell = (v) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
  }
  const backup = (name, rows) => { try { localStorage.setItem(PREFIX + name, toCsv(rows)); return true; } catch (e) { return false; } };
  const backups = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => k.slice(PREFIX.length)).sort(); } catch (e) { return []; } };
  const readBackup = (name) => localStorage.getItem(PREFIX + name);
  const removeBackup = (name) => localStorage.removeItem(PREFIX + name);
  function download(name, text) {
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  const STORAGE = { COLUMNS, toCsv, backup, backups, readBackup, removeBackup, download };
  if (typeof module !== "undefined" && module.exports) module.exports = STORAGE;
  else root.STORAGE = STORAGE;
})(typeof window !== "undefined" ? window : globalThis);
