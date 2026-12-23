let allPhotos = [];
let filteredPhotos = [];
let albumFoldersMap = {};
let activeFilter = 'all';
let activeAlbum = 'ALL';
let visibleCount = 24;
let currentLightboxIndex = 0;
let lightboxModalInstance = null;
let touchStartX = 0;

document.addEventListener("DOMContentLoaded", () => {
    const modalEl = document.getElementById('lightboxModal');
    if (modalEl) {
        lightboxModalInstance = new bootstrap.Modal(modalEl);
    }

    document.querySelectorAll('.ig-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.ig-tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeFilter = btn.dataset.filter || 'all';
            activeAlbum = 'ALL';
            visibleCount = 24;
            applyFilters();
        });
    });

    const btnRefresh = document.getElementById('btnRefreshGaleri');
    if (btnRefresh) {
        btnRefresh.addEventListener('click', () => {
            localStorage.removeItem('KT_CACHE_getDokumentasi_{}');
            loadDokumentasi(true);
        });
    }

    const btnLoadMore = document.getElementById('btnLoadMore');
    if (btnLoadMore) {
        btnLoadMore.addEventListener('click', () => {
            visibleCount += 24;
            renderGrid();
        });
    }

    const btnPrev = document.getElementById('btnLightboxPrev');
    const btnNext = document.getElementById('btnLightboxNext');
    if (btnPrev) btnPrev.addEventListener('click', () => navigateLightbox(-1));
    if (btnNext) btnNext.addEventListener('click', () => navigateLightbox(1));

    const btnCopy = document.getElementById('btnLightboxCopy');
    if (btnCopy) {
        btnCopy.addEventListener('click', copyCurrentPhotoLink);
    }

    const mediaEl = document.getElementById('lightboxMedia');
    if (mediaEl) {
        mediaEl.addEventListener('touchstart', e => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });
        mediaEl.addEventListener('touchend', e => {
            const diff = e.changedTouches[0].screenX - touchStartX;
            if (Math.abs(diff) > 50) {
                navigateLightbox(diff < 0 ? 1 : -1);
            }
        }, { passive: true });
    }

    document.addEventListener('keydown', e => {
        if (!modalEl || !modalEl.classList.contains('show')) return;
        if (e.key === 'ArrowRight') navigateLightbox(1);
        if (e.key === 'ArrowLeft') navigateLightbox(-1);
    });

    const container = document.getElementById('galeriContainer');
    if (container) {
        container.addEventListener('click', e => {
            const tile = e.target.closest('.ig-tile');
            if (!tile) return;
            const index = parseInt(tile.dataset.index, 10);
            if (!Number.isNaN(index)) openLightbox(index);
        });
    }

    loadDokumentasi(false);
});

function renderSkeleton() {
    const container = document.getElementById('galeriContainer');
    if (!container) return;
    container.innerHTML = Array(9).fill('<div class="skeleton ig-skeleton"></div>').join('');
}

async function loadDokumentasi(forceRefresh = false) {
    const container = document.getElementById('galeriContainer');
    const btnRefresh = document.getElementById('btnRefreshGaleri');
    if (!container) return;

    if (forceRefresh && btnRefresh) {
        btnRefresh.disabled = true;
        btnRefresh.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i>';
    }

    renderSkeleton();

    const response = await fetchAPI('getDokumentasi', {}, !forceRefresh);

    if (btnRefresh) {
        btnRefresh.disabled = false;
        btnRefresh.innerHTML = '<i class="fa-solid fa-rotate"></i>';
    }

    if (!response || !Array.isArray(response.data) || response.data.length === 0) {
        allPhotos = [];
        filteredPhotos = [];
        updateStats(response && response.meta);
        renderAlbumChips();
        container.innerHTML = `
            <div class="text-center text-muted py-5" style="grid-column: 1 / -1;">
                <i class="fa-regular fa-images fa-3x mb-3 opacity-50"></i>
                <p class="mb-1 fw-semibold">Belum ada foto dokumentasi.</p>
                <small>Upload foto melalui panel admin atau masukkan foto ke folder Google Drive yang telah diatur.</small>
            </div>
        `;
        toggleLoadMore(false);
        return;
    }

    allPhotos = response.data;
    updateStats(response.meta);
    applyFilters();
}

function getPhotoDriveId(item) {
    return item.drive_id || extractDriveFileId(item.gambar || item.drive_url || '');
}

function updateStats(meta) {
    const totalEl = document.getElementById('igTotalFoto');
    const albumEl = document.getElementById('igTotalAlbum');
    const driveWrap = document.getElementById('igDriveStatWrap');
    const driveEl = document.getElementById('igDriveCount');
    const folderBtn = document.getElementById('btnOpenDriveFolder');

    albumFoldersMap = (meta && meta.album_folders && typeof meta.album_folders === 'object')
        ? { ...meta.album_folders }
        : {};

    allPhotos.forEach(p => {
        const alb = (p.album || 'Dokumentasi').trim();
        const url = (p.album_drive_url || '').toString().trim();
        if (alb && url && !albumFoldersMap[alb]) {
            albumFoldersMap[alb] = url;
        }
    });

    const albums = new Set(allPhotos.map(p => (p.album || 'Dokumentasi').trim()).filter(Boolean));
    const driveCount = allPhotos.filter(p => Boolean(getPhotoDriveId(p))).length;

    if (totalEl) totalEl.innerText = allPhotos.length;
    if (albumEl) albumEl.innerText = albums.size;

    if (driveWrap && driveEl) {
        if (driveCount > 0) {
            driveEl.innerText = driveCount;
            driveWrap.classList.remove('d-none');
        } else {
            driveWrap.classList.add('d-none');
        }
    }

    if (folderBtn) {
        if (meta && meta.drive_folder_url) {
            folderBtn.href = meta.drive_folder_url;
            folderBtn.classList.remove('d-none');
        } else {
            folderBtn.classList.add('d-none');
        }
    }
}

function getBaseList() {
    if (activeFilter === 'drive') {
        return allPhotos.filter(item => Boolean(getPhotoDriveId(item)));
    }
    return allPhotos;
}

function renderAlbumChips() {
    const bar = document.getElementById('igAlbumBar');
    if (!bar) return;

    const baseList = getBaseList();
    const albumSet = [...new Set(baseList.map(p => (p.album || 'Dokumentasi').trim()).filter(Boolean))];

    if (albumSet.length <= 1) {
        bar.classList.add('d-none');
        bar.innerHTML = '';
        return;
    }

    bar.classList.remove('d-none');
    bar.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `ig-album-chip ${activeAlbum === 'ALL' ? 'active' : ''}`;
    allBtn.textContent = `Semua (${baseList.length})`;
    allBtn.addEventListener('click', () => {
        activeAlbum = 'ALL';
        visibleCount = 24;
        applyFilters();
    });
    bar.appendChild(allBtn);

    albumSet.forEach(album => {
        const count = baseList.filter(p => (p.album || 'Dokumentasi').trim() === album).length;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `ig-album-chip ${activeAlbum === album ? 'active' : ''}`;
        chip.textContent = `${album} (${count})`;
        chip.addEventListener('click', () => {
            activeAlbum = album;
            visibleCount = 24;
            applyFilters();
        });
        bar.appendChild(chip);
    });
}

function applyFilters() {
    const baseList = getBaseList();
    filteredPhotos = activeAlbum === 'ALL'
        ? baseList
        : baseList.filter(item => (item.album || 'Dokumentasi').trim() === activeAlbum);

    const albumDriveWrap = document.getElementById('igAlbumDriveWrap');
    const albumDriveBtn = document.getElementById('btnOpenAlbumDrive');
    const albumDriveName = document.getElementById('igAlbumDriveName');
    if (albumDriveWrap && albumDriveBtn && albumDriveName) {
        const albumUrl = activeAlbum !== 'ALL' ? (albumFoldersMap[activeAlbum] || '') : '';
        if (albumUrl && /^https?:\/\//i.test(albumUrl)) {
            albumDriveBtn.href = albumUrl;
            albumDriveName.textContent = activeAlbum;
            albumDriveWrap.classList.remove('d-none');
        } else {
            albumDriveWrap.classList.add('d-none');
        }
    }

    renderAlbumChips();
    renderGrid();
}

function renderGrid() {
    const container = document.getElementById('galeriContainer');
    if (!container) return;

    container.innerHTML = '';

    if (filteredPhotos.length === 0) {
        container.innerHTML = `
            <div class="text-center text-muted py-5" style="grid-column: 1 / -1;">
                <i class="fa-regular fa-folder-open fa-2x mb-2 opacity-50"></i>
                <p class="mb-0">Tidak ada foto pada filter ini.</p>
            </div>
        `;
        toggleLoadMore(false);
        return;
    }

    const slice = filteredPhotos.slice(0, visibleCount);
    const fragment = document.createDocumentFragment();

    slice.forEach((item, index) => {
        const rawSrc = item.gambar || item.drive_url || '';
        const thumbSrc = getImageUrl(rawSrc, 'w800');
        const fallbackSrc = getDriveFallbackUrl(rawSrc, 'w800');
        const title = item.judul || 'Dokumentasi';
        const album = item.album || 'Dokumentasi';
        const dateText = item.tanggal ? formatTanggal(item.tanggal) : '';
        const isDrive = Boolean(getPhotoDriveId(item));

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'ig-tile';
        tile.dataset.index = index;
        tile.setAttribute('aria-label', title);

        const img = document.createElement('img');
        img.src = thumbSrc;
        img.alt = title;
        img.loading = 'lazy';
        img.addEventListener('error', function onErr() {
            if (!this.dataset.triedFallback && fallbackSrc !== thumbSrc) {
                this.dataset.triedFallback = '1';
                this.src = fallbackSrc;
            } else {
                this.removeEventListener('error', onErr);
                this.src = getPlaceholderImage('Foto');
            }
        });
        tile.appendChild(img);

        if (isDrive) {
            const badge = document.createElement('span');
            badge.className = 'ig-drive-badge';
            badge.title = 'Foto dari Google Drive';
            badge.innerHTML = '<i class="fa-brands fa-google-drive"></i>';
            tile.appendChild(badge);
        }

        const overlay = document.createElement('div');
        overlay.className = 'ig-overlay';
        overlay.innerHTML = `
            <div class="ig-overlay-title">${escapeHtml(title)}</div>
            <div class="ig-overlay-meta">
                <span><i class="fa-regular fa-folder me-1"></i>${escapeHtml(album)}</span>
                ${dateText ? `<span><i class="fa-regular fa-calendar me-1"></i>${escapeHtml(dateText)}</span>` : ''}
            </div>
        `;
        tile.appendChild(overlay);

        fragment.appendChild(tile);
    });

    container.appendChild(fragment);
    toggleLoadMore(filteredPhotos.length > visibleCount);
}

function toggleLoadMore(show) {
    const wrap = document.getElementById('igLoadMoreWrap');
    if (wrap) wrap.classList.toggle('d-none', !show);
}

function openLightbox(index) {
    if (!filteredPhotos.length) return;
    currentLightboxIndex = Math.max(0, Math.min(index, filteredPhotos.length - 1));
    updateLightboxContent();
    if (lightboxModalInstance) lightboxModalInstance.show();
}

function navigateLightbox(step) {
    if (filteredPhotos.length <= 1) return;
    currentLightboxIndex = (currentLightboxIndex + step + filteredPhotos.length) % filteredPhotos.length;
    updateLightboxContent();
}

function updateLightboxContent() {
    const item = filteredPhotos[currentLightboxIndex];
    if (!item) return;

    const rawSrc = item.gambar || item.drive_url || '';
    const driveId = getPhotoDriveId(item);
    const fullSrc = getImageUrl(rawSrc, 'w1600');
    const fallbackSrc = getDriveFallbackUrl(rawSrc, 'w1600');

    const imgEl = document.getElementById('lightboxImg');
    if (imgEl) {
        delete imgEl.dataset.triedFallback;
        imgEl.onerror = function () {
            if (!this.dataset.triedFallback && fallbackSrc !== fullSrc) {
                this.dataset.triedFallback = '1';
                this.src = fallbackSrc;
            } else {
                this.onerror = null;
                this.src = getPlaceholderImage('Foto tidak tersedia');
            }
        };
        imgEl.src = fullSrc;
        imgEl.alt = item.judul || 'Dokumentasi';
    }

    document.getElementById('lightboxTitle').textContent = item.judul || 'Dokumentasi';
    document.getElementById('lightboxAlbum').textContent = item.album || 'Dokumentasi';

    const descEl = document.getElementById('lightboxDesc');
    if (item.deskripsi && item.deskripsi.toString().trim() !== '') {
        descEl.textContent = item.deskripsi;
        descEl.classList.remove('d-none');
    } else {
        descEl.textContent = '';
        descEl.classList.add('d-none');
    }

    document.getElementById('lightboxDate').textContent = item.tanggal ? formatTanggal(item.tanggal) : '-';
    document.getElementById('lightboxCounter').textContent = `${currentLightboxIndex + 1}/${filteredPhotos.length}`;

    const sourceEl = document.getElementById('lightboxSource');
    const sourceWrap = document.getElementById('lightboxSourceWrap');
    if (sourceEl && sourceWrap) {
        sourceEl.textContent = driveId ? 'Google Drive' : 'Galeri Web';
        sourceWrap.classList.remove('d-none');
    }

    const driveBtn = document.getElementById('btnLightboxDrive');
    const albumBtn = document.getElementById('btnLightboxAlbumDrive');
    const dlBtn = document.getElementById('btnLightboxDownload');
    if (driveBtn) {
        if (driveId) {
            driveBtn.href = item.drive_url || `https://drive.google.com/file/d/${driveId}/view`;
            driveBtn.classList.remove('d-none');
        } else {
            driveBtn.classList.add('d-none');
        }
    }
    if (albumBtn) {
        const albName = (item.album || 'Dokumentasi').trim();
        const albUrl = (item.album_drive_url || albumFoldersMap[albName] || '').toString().trim();
        if (albUrl && /^https?:\/\//i.test(albUrl)) {
            albumBtn.href = albUrl;
            albumBtn.classList.remove('d-none');
        } else {
            albumBtn.classList.add('d-none');
        }
    }
    if (dlBtn) {
        dlBtn.href = driveId ? `https://drive.google.com/uc?export=download&id=${driveId}` : fullSrc;
    }

    const hasMultiple = filteredPhotos.length > 1;
    document.getElementById('btnLightboxPrev').classList.toggle('d-none', !hasMultiple);
    document.getElementById('btnLightboxNext').classList.toggle('d-none', !hasMultiple);
}

async function copyCurrentPhotoLink() {
    const item = filteredPhotos[currentLightboxIndex];
    const btn = document.getElementById('btnLightboxCopy');
    if (!item || !btn) return;

    const driveId = getPhotoDriveId(item);
    const link = driveId
        ? (item.drive_url || `https://drive.google.com/file/d/${driveId}/view`)
        : getImageUrl(item.gambar || '', 'w1600');

    try {
        await navigator.clipboard.writeText(link);
        const orig = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check text-success"></i>';
        setTimeout(() => { btn.innerHTML = orig; }, 1500);
    } catch (err) {
        window.prompt('Salin tautan foto:', link);
    }
}
