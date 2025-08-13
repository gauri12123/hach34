function getToken() {
  return localStorage.getItem('token');
}

async function api(path) {
  const token = getToken();
  const res = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function logout() {
  localStorage.removeItem('token');
  window.location.href = '/';
}

async function init() {
  const token = getToken();
  if (!token) return logout();

  try {
    const { user } = await api('/api/me');
    document.getElementById('welcome').textContent = `${user.name} (${user.role})`;

    const links = document.getElementById('roleLinks');
    links.innerHTML = '';

    const role = String(user.role).replace(/\s+/g, '');

    const cards = [];
    if (role === 'Admin') {
      cards.push({ label: 'Admin Area', path: '/api/secure/admin' });
    }
    if (role === 'HOD') {
      cards.push({ label: 'HOD Area', path: '/api/secure/hod' });
    }
    if (role === 'Faculty') {
      cards.push({ label: 'Faculty Area', path: '/api/secure/faculty' });
    }
    if (role === 'Student') {
      cards.push({ label: 'Student Area', path: '/api/secure/student' });
    }
    if (role === 'Parent') {
      cards.push({ label: 'Parent Area', path: '/api/secure/parent' });
    }
    if (role === 'Librarian') {
      cards.push({ label: 'Librarian Area', path: '/api/secure/librarian' });
    }
    if (role === 'PlacementOfficer') {
      cards.push({ label: 'Placement Area', path: '/api/secure/placement' });
    }

    for (const card of cards) {
      const el = document.createElement('button');
      el.className = 'card';
      el.textContent = card.label;
      el.onclick = async () => {
        try {
          const data = await api(card.path);
          alert(`${card.label}: ${data.message}`);
        } catch (err) {
          alert(err.message);
        }
      };
      links.appendChild(el);
    }
  } catch (err) {
    alert('Session invalid. Please login again.');
    return logout();
  }
}

init();

document.getElementById('logout').addEventListener('click', logout);