/**
 * 轻跑校园 · 格式化与辅助工具
 */

function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

function toDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val === 'number') return new Date(val);
  if (typeof val === 'string') return new Date(val);
  return null;
}

function formatDateTime(val) {
  const d = toDate(val);
  if (!d || isNaN(d.getTime())) return '--';
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatRelativeTime(val) {
  const d = toDate(val);
  if (!d || isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}小时前`;
  return formatDateTime(d);
}

function formatCountdown(deadlineVal) {
  const d = toDate(deadlineVal);
  if (!d || isNaN(d.getTime())) return { text: '不限时间', urgent: false, expired: false };
  const diff = d.getTime() - Date.now();
  if (diff <= 0) {
    return { text: '已超时', urgent: true, expired: true };
  }
  const mins = Math.ceil(diff / 60000);
  if (mins < 60) {
    return { text: `剩${mins}分钟`, urgent: mins <= 25, expired: false };
  }
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return {
    text: remMins > 0 ? `剩${hrs}小时${remMins}分` : `剩${hrs}小时`,
    urgent: false,
    expired: false
  };
}

function formatReward(val) {
  const num = Number(val);
  if (isNaN(num)) return '0.0';
  return num % 1 === 0 ? `${num}` : num.toFixed(1);
}

function maskSecretCode(code) {
  if (!code) return '';
  const str = String(code);
  if (str.length <= 2) return '**';
  return `${str.slice(0, 2)}${'*'.repeat(Math.min(6, str.length - 2))}`;
}

module.exports = {
  formatDateTime,
  formatRelativeTime,
  formatCountdown,
  formatReward,
  maskSecretCode
};
