let dokData = [];
let isEditMode = false;
let userRole = 'USER';

document.addEventListener("DOMContentLoaded", () => {
    const userStr = localStorage.getItem('KT_USER');
    if (userStr) {
        const userObj = JSON.parse(userStr);
        userRole = userObj.role;
    }

    const fileInput = document.getElementById('gambarInput');
    const driveInput = document.getElementById('gambarDriveUrl');
    if (fileInput) fileInput.addEventListener('change', handlePreviewFile);
    if (driveInput) driveInput.addEventListener('input', handlePreviewDriveUrl);

    loadTableDokumentasi();
    document.getElementById('formDokumentasi').addEventListener('submit', handleSaveDokumentasi);
});

function setPreviewImage(src) {
    const wrap = document.getElementById('previewGambarWrap');
    const img = document.getElementById('previewGambar');
    if (!wrap || !img) return;
    if (src) {
        img.src = src;
        wrap.classList.remove('d-none');
    } else {
        img.src = '';
        wrap.classList.add('d-none');
    }
}

function handlePreviewFile(e) {
    const file = e.target.files[0];
    if (!file) {
        handlePreviewDriveUrl();
        return;
    }
    const reader = new FileReader();
    reader.onload = ev => setPreviewImage(ev.target.result);
    reader.readAsDataURL(file);
}

function handlePreviewDriveUrl() {
    const fileInput = document.getElementById('gambarInput');
    if (fileInput && fileInput.files.length > 0) return;

    const val = (document.getElementById('gambarDriveUrl').value || '').trim();
    const lama = (document.getElementById('gambarLama').value || '').trim();
    const target = val || lama;
    if (!target) {
        setPreviewImage('');
        return;
    }
    setPreviewImage(getImageUrl(target, 'w400'));
}

async function loadTableDokumentasi() {
    const tbody = document.getElementById('tableDokumentasiBody');
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4"><i class="fa-solid fa-circle-notch fa-spin"></i> Memuat data...</td></tr>`;

    const res = await fetchAPI('getAdminDokumentasi', {}, false);

    if (res && res.success) {
        dokData = res.data || [];
        renderTable(dokData);
    } else {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-danger">Gagal memuat data dokumentasi.</td></tr>`;
    }
}

function renderTable(data) {
    const tbody = document.getElementById('tableDokumentasiBody');
    tbody.innerHTML = '';

    if (data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">Belum ada dokumentasi.</td></tr>`;
        return;
    }

    data.forEach(item => {
        const statusBadge = item.status === 'published'
            ? `<span class="badge bg-success">Published</span>`
            : `<span class="badge bg-secondary">Draft</span>`;

        const imgThumb = item.gambar
            ? `<img src="${escapeHtml(getImageUrl(item.gambar, 'w400'))}" class="rounded" style="width:60px; height:60px; object-fit:cover;" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='flex';"><div class="bg-light rounded d-flex align-items-center justify-content-center text-muted" style="width:60px; height:60px; display:none;"><i class="fa-solid fa-image"></i></div>`
            : `<div class="bg-light rounded d-flex align-items-center justify-content-center text-muted" style="width:60px; height:60px;"><i class="fa-solid fa-image"></i></div>`;

        const safeAlbum = escapeHtml(item.album || '-');
        const albumDriveLink = item.album_drive_url && /^https?:\/\//i.test(item.album_drive_url)
            ? `<div class="mt-1"><a href="${escapeHtml(item.album_drive_url)}" target="_blank" rel="noopener noreferrer" class="badge bg-light text-primary border text-decoration-none"><i class="fa-brands fa-google-drive me-1"></i>Link Album</a></div>`
            : '';

        let actionButtons = `<button class="btn btn-sm btn-primary me-1" onclick="editDokumentasi('${escapeHtml(item.id)}')" title="Edit"><i class="fa-solid fa-edit"></i></button>`;

        if (userRole === 'ADMIN') {
            actionButtons += `<button class="btn btn-sm btn-danger" onclick="deleteDokumentasi('${escapeHtml(item.id)}')" title="Hapus"><i class="fa-solid fa-trash"></i></button>`;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${imgThumb}</td>
            <td class="fw-bold">${escapeHtml(item.judul || '-')}</td>
            <td>${safeAlbum}${albumDriveLink}</td>
            <td>${formatTanggal(item.tanggal)}</td>
            <td>${statusBadge}</td>
            <td class="text-end">${actionButtons}</td>
        `;
        tbody.appendChild(tr);
    });
}

function showForm() {
    isEditMode = false;
    document.getElementById('formDokumentasi').reset();
    document.getElementById('dokId').value = '';
    document.getElementById('gambarLama').value = '';
    document.getElementById('gambarDriveUrl').value = '';
    document.getElementById('album_drive_url').value = '';
    document.getElementById('tanggal').value = new Date().toISOString().split('T')[0];
    document.getElementById('gambarInput').required = false;
    setPreviewImage('');

    document.getElementById('formTitle').innerText = 'Tambah Foto Baru';
    document.getElementById('viewList').classList.add('d-none');
    document.getElementById('viewForm').classList.remove('d-none');
}

function hideForm() {
    document.getElementById('viewForm').classList.add('d-none');
    document.getElementById('viewList').classList.remove('d-none');
}

function editDokumentasi(id) {
    const item = dokData.find(d => d.id === id);
    if (!item) return;

    isEditMode = true;
    document.getElementById('dokId').value = item.id;
    document.getElementById('judul').value = item.judul || '';
    document.getElementById('album').value = item.album || '';
    document.getElementById('tanggal').value = item.tanggal ? String(item.tanggal).split('T')[0] : '';
    document.getElementById('status').value = item.status || 'published';
    document.getElementById('deskripsi').value = item.deskripsi || '';
    document.getElementById('gambarLama').value = item.gambar || '';
    document.getElementById('gambarDriveUrl').value = '';
    document.getElementById('album_drive_url').value = item.album_drive_url || '';
    document.getElementById('gambarInput').value = '';
    document.getElementById('gambarInput').required = false;
    setPreviewImage(item.gambar ? getImageUrl(item.gambar, 'w400') : '');

    document.getElementById('formTitle').innerText = 'Edit Dokumentasi';
    document.getElementById('viewList').classList.add('d-none');
    document.getElementById('viewForm').classList.remove('d-none');
}

const fileToBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

async function handleSaveDokumentasi(e) {
    e.preventDefault();

    const btnSave = document.getElementById('btnSaveDokumentasi');
    const originalText = btnSave.innerHTML;

    const fileInput = document.getElementById('gambarInput');
    const drivePhotoUrl = document.getElementById('gambarDriveUrl').value.trim();
    const albumDriveUrl = document.getElementById('album_drive_url').value.trim();
    const gambarLama = document.getElementById('gambarLama').value.trim();

    if (!isEditMode && fileInput.files.length === 0 && !drivePhotoUrl && !albumDriveUrl) {
        Swal.fire('Perhatian', 'Harap upload foto, isi Link Foto Google Drive, atau isi Link Google Drive Album/Folder.', 'warning');
        return;
    }

    btnSave.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Menyimpan...';
    btnSave.disabled = true;

    try {
        let imageBase64 = '';

        if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            if (file.size > 2 * 1024 * 1024) {
                Swal.fire('Gagal', 'Ukuran foto maksimal 2MB', 'error');
                btnSave.innerHTML = originalText;
                btnSave.disabled = false;
                return;
            }
            imageBase64 = await fileToBase64(file);
        }

        const dateVal = document.getElementById('tanggal').value;
        const yearVal = new Date(dateVal).getFullYear().toString();
        const gambarFinal = drivePhotoUrl ? getImageUrl(drivePhotoUrl, 'w1000') : gambarLama;

        const payloadData = {
            id: document.getElementById('dokId').value,
            judul: document.getElementById('judul').value.trim(),
            album: document.getElementById('album').value.trim(),
            deskripsi: document.getElementById('deskripsi').value.trim(),
            tanggal: dateVal,
            tahun: yearVal,
            status: document.getElementById('status').value,
            gambar: gambarFinal,
            album_drive_url: albumDriveUrl,
            imageBase64: imageBase64
        };

        const action = isEditMode ? 'updateDokumentasi' : 'createDokumentasi';
        const res = await postAPI(action, payloadData, true);

        if (res && res.success) {
            Swal.fire('Berhasil', res.message, 'success').then(() => {
                hideForm();
                loadTableDokumentasi();
                localStorage.removeItem('KT_CACHE_getDokumentasi_{}');
            });
        } else {
            Swal.fire('Gagal', res ? res.message : 'Terjadi kesalahan sistem', 'error');
        }
    } catch (error) {
        Swal.fire('Error', 'Gagal memproses data.', 'error');
    } finally {
        btnSave.innerHTML = originalText;
        btnSave.disabled = false;
    }
}

function deleteDokumentasi(id) {
    Swal.fire({
        title: 'Hapus Foto?',
        text: 'Foto akan dihapus secara permanen dari database!',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Ya, Hapus!'
    }).then(async (result) => {
        if (result.isConfirmed) {
            Swal.showLoading();
            const res = await postAPI('deleteDokumentasi', { id: id }, true);

            if (res && res.success) {
                Swal.fire('Terhapus!', res.message, 'success');
                loadTableDokumentasi();
                localStorage.removeItem('KT_CACHE_getDokumentasi_{}');
            } else {
                Swal.fire('Gagal', res ? res.message : 'Gagal menghapus', 'error');
            }
        }
    });
}
