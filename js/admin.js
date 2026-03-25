/**
 * Admin dashboard UI: tabs, login demo, blog form toggle, modals, fake upload progress.
 * For production: point login form at your server and remove or gate the demo login handler below.
 */
(function () {
  var DEMO_LOGIN = true; // set false to let the login form submit to action URL normally

  var loginSection = document.getElementById('admin-login');
  var loginForm = document.getElementById('login-form');
  var loginError = document.getElementById('login-error');
  var adminApp = document.getElementById('admin-app');
  var welcomeName = document.getElementById('admin-username');
  var btnLogout = document.getElementById('btn-logout');

  var tabs = document.querySelectorAll('.admin-tab');
  var panels = document.querySelectorAll('.admin-panel');

  var blogListView = document.getElementById('blog-list-view');
  var blogFormView = document.getElementById('blog-form-view');
  var btnNewBlog = document.getElementById('btn-new-blog');
  var blogFormCancel = document.getElementById('blog-form-cancel');
  var blogFormTitle = document.getElementById('blog-form-title');

  var reviewsListWrap = document.getElementById('reviews-list-wrap');
  var reviewFormWrap = document.getElementById('review-form-wrap');
  var reviewsTbody = document.getElementById('reviews-tbody');
  var reviewForm = document.getElementById('review-form');
  var reviewFormHeading = document.getElementById('review-form-heading');
  var reviewEditId = document.getElementById('review-edit-id');
  var btnNewReview = document.getElementById('btn-new-review');
  var reviewFormCancel = document.getElementById('review-form-cancel');
  var confirmDeleteReview = document.getElementById('confirm-delete-review');

  var pendingDeleteReviewId = null;

  var videoForm = document.getElementById('video-upload-form');
  var videoProgress = document.getElementById('video-progress');
  var videoProgressFill = document.getElementById('video-progress-fill');
  var videoProgressPct = document.getElementById('video-progress-pct');

  var modalBlog = document.getElementById('modal-delete-blog');
  var modalReview = document.getElementById('modal-delete-review');

  function showDashboard(username) {
    if (welcomeName) welcomeName.textContent = username || 'Admin';
    loginSection.classList.add('is-hidden');
    adminApp.classList.add('is-visible');
    adminApp.removeAttribute('hidden');
    renderReviewsTable();
  }

  function truncate(str, len) {
    if (!str) return '';
    if (str.length <= len) return str;
    return str.slice(0, len - 1).trim() + '\u2026';
  }

  function renderReviewsTable() {
    if (!reviewsTbody || !window.KamaanConfessions) return;
    var items = window.KamaanConfessions.load();
    reviewsTbody.innerHTML = '';
    var i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' +
        escapeHtml(truncate(it.text, 72)) +
        '</td><td>' +
        escapeHtml(truncate(it.cite, 40)) +
        '</td><td>' +
        escapeHtml(it.variant === 'red' ? 'Red' : 'Cream') +
        '</td><td class="admin-table-actions">' +
        '<button type="button" class="admin-btn-edit" data-action="edit-review" data-review-id="' +
        escapeAttr(it.id) +
        '">Edit</button> ' +
        '<button type="button" class="admin-btn-danger" data-action="delete-review" data-review-id="' +
        escapeAttr(it.id) +
        '">Delete</button>' +
        '</td>';
      reviewsTbody.appendChild(tr);
    }
  }

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function escapeAttr(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
  }

  function resetReviewForm() {
    if (!reviewForm) return;
    reviewForm.reset();
    if (reviewEditId) reviewEditId.value = '';
    if (reviewFormHeading) reviewFormHeading.textContent = 'New confession';
  }

  function showLogin() {
    adminApp.classList.remove('is-visible');
    adminApp.setAttribute('hidden', '');
    loginSection.classList.remove('is-hidden');
    if (loginError) {
      loginError.classList.add('is-hidden');
      loginError.textContent = '';
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', function (e) {
      if (!DEMO_LOGIN) return;
      e.preventDefault();
      var user = document.getElementById('login-user');
      var pass = document.getElementById('login-pass');
      if (!user.value.trim() || !pass.value) {
        if (loginError) {
          loginError.textContent = 'Please enter username and password.';
          loginError.classList.remove('is-hidden');
        }
        return;
      }
      showDashboard(user.value.trim());
    });
  }

  if (btnLogout) {
    btnLogout.addEventListener('click', function () {
      showLogin();
      if (loginForm) loginForm.reset();
    });
  }

  function activateTab(name) {
    tabs.forEach(function (t) {
      var active = t.getAttribute('data-tab') === name;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    panels.forEach(function (p) {
      var id = p.id.replace('panel-', '');
      var active = id === name;
      p.classList.toggle('is-active', active);
      p.hidden = !active;
    });
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activateTab(tab.getAttribute('data-tab'));
    });
  });

  if (btnNewBlog && blogListView && blogFormView) {
    btnNewBlog.addEventListener('click', function () {
      blogListView.classList.add('is-hidden');
      blogFormView.classList.remove('is-hidden');
      if (blogFormTitle) blogFormTitle.textContent = 'Create New Blog';
    });
  }

  if (blogFormCancel && blogListView && blogFormView) {
    blogFormCancel.addEventListener('click', function () {
      blogFormView.classList.add('is-hidden');
      blogListView.classList.remove('is-hidden');
    });
  }

  document.getElementById('blog-form') &&
    document.getElementById('blog-form').addEventListener('submit', function (e) {
      e.preventDefault();
      blogFormView.classList.add('is-hidden');
      blogListView.classList.remove('is-hidden');
    });

  if (btnNewReview && reviewFormWrap) {
    btnNewReview.addEventListener('click', function () {
      resetReviewForm();
      reviewFormWrap.classList.remove('is-hidden');
    });
  }

  if (reviewFormCancel && reviewFormWrap) {
    reviewFormCancel.addEventListener('click', function () {
      reviewFormWrap.classList.add('is-hidden');
      resetReviewForm();
    });
  }

  if (reviewForm && window.KamaanConfessions) {
    reviewForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = reviewForm.querySelector('[name="text"]');
      var cite = reviewForm.querySelector('[name="cite"]');
      var variant = reviewForm.querySelector('[name="variant"]');
      if (!text || !cite || !text.value.trim() || !cite.value.trim()) return;
      var KC = window.KamaanConfessions;
      var list = KC.load();
      var editId = reviewEditId && reviewEditId.value;
      var entry = {
        id: editId || KC.newId(),
        text: text.value.trim(),
        cite: cite.value.trim(),
        variant: variant && variant.value === 'red' ? 'red' : 'cream',
      };
      var out = [];
      var replaced = false;
      var j;
      if (editId) {
        for (j = 0; j < list.length; j++) {
          if (list[j].id === editId) {
            out.push(entry);
            replaced = true;
          } else out.push(list[j]);
        }
        if (!replaced) out.push(entry);
      } else {
        out = list.slice();
        out.push(entry);
      }
      KC.save(out);
      renderReviewsTable();
      reviewFormWrap.classList.add('is-hidden');
      resetReviewForm();
    });
  }

  document.addEventListener('click', function (e) {
    var editBtn = e.target.closest('[data-action="edit-review"]');
    if (editBtn && window.KamaanConfessions && reviewFormWrap && reviewForm) {
      var rid = editBtn.getAttribute('data-review-id');
      if (!rid) return;
      var list = window.KamaanConfessions.load();
      var found = null;
      var k;
      for (k = 0; k < list.length; k++) {
        if (list[k].id === rid) {
          found = list[k];
          break;
        }
      }
      if (!found) return;
      if (reviewEditId) reviewEditId.value = found.id;
      var t = reviewForm.querySelector('[name="text"]');
      var c = reviewForm.querySelector('[name="cite"]');
      var v = reviewForm.querySelector('[name="variant"]');
      if (t) t.value = found.text;
      if (c) c.value = found.cite;
      if (v) v.value = found.variant === 'red' ? 'red' : 'cream';
      if (reviewFormHeading) reviewFormHeading.textContent = 'Edit confession';
      reviewFormWrap.classList.remove('is-hidden');
    }
  });

  if (confirmDeleteReview) {
    confirmDeleteReview.addEventListener('click', function () {
      if (!pendingDeleteReviewId || !window.KamaanConfessions) {
        closeModal('modal-delete-review');
        return;
      }
      var KC = window.KamaanConfessions;
      var list = KC.load().filter(function (x) {
        return x.id !== pendingDeleteReviewId;
      });
      KC.save(list);
      pendingDeleteReviewId = null;
      renderReviewsTable();
      closeModal('modal-delete-review');
    });
  }

  document.getElementById('seo-form') &&
    document.getElementById('seo-form').addEventListener('submit', function (e) {
      e.preventDefault();
    });

  function openModal(el) {
    if (!el) return;
    el.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    var el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return;
    el.classList.remove('is-open');
    document.body.style.overflow = '';
    if (typeof id === 'string' && id === 'modal-delete-review') pendingDeleteReviewId = null;
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action="delete-blog"]');
    if (btn) {
      e.preventDefault();
      openModal(modalBlog);
    }
    btn = e.target.closest('[data-action="delete-review"]');
    if (btn) {
      e.preventDefault();
      pendingDeleteReviewId = btn.getAttribute('data-review-id') || null;
      openModal(modalReview);
    }
  });

  document.querySelectorAll('[data-close]').forEach(function (b) {
    b.addEventListener('click', function () {
      closeModal(b.getAttribute('data-close'));
    });
  });

  [modalBlog, modalReview].forEach(function (m) {
    if (!m) return;
    m.addEventListener('click', function (e) {
      if (e.target === m) closeModal(m.id);
    });
  });

  if (videoForm && videoProgress && videoProgressFill && videoProgressPct) {
    videoForm.addEventListener('submit', function (e) {
      e.preventDefault();
      videoProgress.classList.remove('is-hidden');
      var p = 0;
      var t = setInterval(function () {
        p += Math.random() * 18 + 5;
        if (p >= 100) {
          p = 100;
          clearInterval(t);
          setTimeout(function () {
            videoProgress.classList.add('is-hidden');
            videoProgressFill.style.width = '0%';
            videoProgressPct.textContent = '0%';
            videoForm.reset();
          }, 400);
        }
        videoProgressFill.style.width = p + '%';
        videoProgressPct.textContent = Math.round(p) + '%';
      }, 200);
    });
  }

  // Initial panel state: only blogs visible
  activateTab('blogs');
})();
