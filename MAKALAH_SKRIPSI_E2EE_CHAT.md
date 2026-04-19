# Perancangan dan Implementasi Sistem Chat Berbasis End-to-End Encryption untuk Menjaga Kerahasiaan Dokumen Penawaran Harga dalam Proses Tender Bisnis

## BAB I PROJECT CHARTER

### 1.1. Latar Belakang
Transformasi digital dalam kegiatan bisnis membuat proses pengadaan dan tender semakin bergantung pada media komunikasi elektronik. Di dalam proses tersebut, dokumen penawaran harga merupakan salah satu aset informasi paling kritikal karena memuat strategi finansial perusahaan, posisi kompetitif, serta keputusan komersial yang sangat sensitif. Ketika dokumen seperti ini berpindah melalui kanal komunikasi yang tidak dirancang khusus untuk kerahasiaan tingkat tinggi, potensi kebocoran meningkat secara signifikan.

Kebocoran informasi penawaran harga tidak hanya berdampak pada aspek teknis keamanan data, tetapi juga dapat mengganggu fairness tender. Dalam praktiknya, kebocoran dapat membuka peluang kolusi, menimbulkan manipulasi harga, mengurangi kepercayaan antar pihak, bahkan berujung pada kerugian hukum dan reputasi. Oleh sebab itu, kebutuhan terhadap mekanisme komunikasi yang menjaga kerahasiaan dokumen tender tidak lagi bersifat opsional, melainkan menjadi kebutuhan operasional yang fundamental.

Permasalahan utama pada banyak platform komunikasi umum adalah tingginya ketergantungan pada keamanan sisi server. Meskipun data umumnya dienkripsi saat transit, server sering kali masih memiliki titik akses terhadap isi data dalam bentuk plaintext, misalnya saat proses pemrosesan pesan atau penyimpanan. Model seperti ini menempatkan server sebagai pihak yang sangat dipercaya. Jika server atau administratornya terekspos, informasi sensitif tetap berisiko bocor.

Pendekatan End-to-End Encryption (E2EE) menawarkan perubahan paradigma. Enkripsi dilakukan di perangkat pengirim, dan dekripsi hanya dapat dilakukan oleh penerima yang memiliki kunci yang tepat. Server tidak lagi berperan sebagai penjaga isi informasi, tetapi hanya sebagai perantara pengiriman ciphertext. Dalam konteks tender bisnis, pendekatan ini sangat relevan karena menurunkan permukaan serangan dari sisi infrastruktur pusat.

Berdasarkan kebutuhan tersebut, penelitian ini merancang dan mengimplementasikan sistem chat berbasis web dengan E2EE untuk mendukung pertukaran pesan dan dokumen penawaran harga. Sistem dibangun agar mampu menjaga kerahasiaan isi pesan, metadata penting lampiran, serta mendukung pola komunikasi real-time yang tetap mudah digunakan oleh pengguna non-teknis.

### 1.2. Permasalahan
Penelitian ini berangkat dari pertanyaan inti mengenai bagaimana membangun sistem komunikasi tender yang aman tanpa mengorbankan kemudahan operasional. Permasalahan pertama adalah kebutuhan untuk merancang mekanisme pertukaran pesan real-time yang tetap menjaga kerahasiaan tingkat tinggi. Pada sistem komunikasi konvensional, performa real-time sering dianggap bertentangan dengan penerapan kriptografi yang kuat. Penelitian ini berupaya membuktikan bahwa keduanya dapat berjalan bersamaan.

Permasalahan kedua adalah bagaimana memastikan server tidak memiliki kemampuan membaca isi pesan dan lampiran. Pada level implementasi, ini berarti enkripsi harus terjadi sepenuhnya di sisi klien sebelum data dikirim ke jaringan, termasuk untuk data biner seperti dokumen tender. Dengan kata lain, server tidak boleh menerima data dalam bentuk yang bisa dibaca manusia.

Permasalahan ketiga berkaitan dengan metadata. Dalam banyak kasus, kebocoran tidak hanya berasal dari isi file, tetapi juga dari nama file, tipe dokumen, dan konteks lampiran. Karena itu, sistem harus dirancang agar metadata sensitif ikut dilindungi. Permasalahan keempat adalah kontrol operasional, khususnya pembatasan ukuran file agar sistem tetap stabil saat digunakan untuk pertukaran dokumen.

Permasalahan kelima adalah lifecycle data. Dalam komunikasi tender, data sesi sering kali hanya relevan dalam rentang waktu tertentu. Jika data sesi dibiarkan tetap berada di server setelah room selesai, risiko residu data meningkat. Oleh sebab itu, penelitian ini juga menyoroti mekanisme penghapusan otomatis saat seluruh anggota room keluar.

### 1.3. Tujuan dan Manfaat Aplikasi
Secara umum, penelitian ini bertujuan menghasilkan rancangan dan prototipe aplikasi chat berbasis web yang menerapkan E2EE untuk menjaga kerahasiaan komunikasi tender bisnis. Tujuan ini diterjemahkan ke dalam implementasi konkret berupa enkripsi pesan teks, enkripsi lampiran dokumen, enkripsi metadata file, pembatasan ukuran file, serta pengelolaan room yang bersifat sementara.

Dari sisi teknis, aplikasi ditujukan untuk memisahkan dengan tegas peran klien dan server. Klien bertanggung jawab terhadap proses kriptografi, sedangkan server berfungsi sebagai relay. Model ini dipilih agar trust model sistem lebih kuat: kompromi server tidak serta-merta membuka isi komunikasi.

Manfaat penelitian ini terbagi ke dua sisi. Pada sisi akademik, penelitian memberikan contoh implementasi kriptografi terapan yang dekat dengan kebutuhan industri, sehingga dapat menjadi referensi untuk studi keamanan aplikasi web. Pada sisi praktis, prototipe memberi gambaran solusi yang dapat dipakai organisasi untuk menurunkan risiko kebocoran informasi tender, meningkatkan kepatuhan terhadap prinsip kerahasiaan, dan memperkuat kepercayaan antar pihak yang bertransaksi.

### 1.4. Deskripsi Produk
Produk yang dihasilkan adalah aplikasi chat web dengan konsep secure room communication. Pengguna masuk ke room menggunakan hash room, lalu melakukan pertukaran pesan dan dokumen secara real-time. Seluruh proses enkripsi dan dekripsi terjadi di sisi browser pengguna. Hal ini membuat server hanya melihat ciphertext beserta metadata teknis minimum untuk keperluan relay.

Alur penggunaan dimulai dari halaman awal yang menyediakan dua jalur: pengguna dapat membuat hash room dari nama room dan password, atau langsung masuk menggunakan hash yang telah tersedia. Setelah masuk room, pengguna dapat mengirim pesan teks dan lampiran. Untuk lampiran, sistem membatasi ukuran maksimal 20MB agar tidak membebani komunikasi WebSocket maupun memori browser.

Pada fitur lampiran, sistem tidak hanya mengenkripsi isi file, tetapi juga metadata penting seperti nama file, tipe MIME, dan ukuran. Ini penting karena dalam skenario bisnis, nama file sering kali sudah memuat konteks sensitif, misalnya nama vendor, nilai penawaran, atau nomor paket tender.

Di sisi antarmuka, aplikasi menyediakan mode preview file di web untuk meningkatkan privasi operasional dan meminimalkan distribusi salinan dokumen. Ketika room sudah tidak memiliki anggota aktif, data sementara room dibersihkan otomatis pada sisi server. Pendekatan ini dirancang untuk mengurangi jejak data residu dan memperkuat karakter ephemeral session.

### 1.5. Keuntungan Yang Diharapkan
Keuntungan utama yang diharapkan dari sistem ini adalah meningkatnya tingkat kerahasiaan komunikasi tender tanpa mempersulit alur kerja pengguna. Dengan E2EE, data sensitif terlindungi sejak titik asal, sehingga risiko kebocoran akibat akses server dapat ditekan. Dalam konteks organisasi, hal ini membantu membangun tata kelola informasi yang lebih kuat.

Selain aspek kerahasiaan, sistem diharapkan memberi keuntungan operasional berupa komunikasi real-time yang lebih terstruktur. Proses koordinasi tender dapat dilakukan dalam room terpisah sesuai kebutuhan proyek, sehingga pembicaraan tidak bercampur dan lebih mudah dikendalikan. Mekanisme auto-purge room juga memberi keuntungan dari sisi minimisasi data, yaitu memastikan sesi yang telah selesai tidak meninggalkan beban data yang tidak perlu.

Dari perspektif pengembangan jangka panjang, prototipe ini diharapkan menjadi fondasi menuju sistem produksi yang lebih matang, misalnya dengan penambahan autentikasi organisasi, key exchange modern, serta integrasi audit keamanan berbasis metadata non-sensitif.

### 1.6. Perencanaan Aktivitas Secara Umum
Perencanaan aktivitas proyek disusun bertahap agar proses pengembangan terarah dan dapat dipertanggungjawabkan secara akademik. Tahap awal difokuskan pada analisis kebutuhan dan studi literatur, khususnya terkait konsep E2EE, algoritma AES-GCM, keamanan aplikasi web, dan karakteristik komunikasi data dalam proses tender.

Setelah kebutuhan dirumuskan, aktivitas berlanjut ke tahap perancangan. Pada tahap ini disusun arsitektur sistem, desain alur room, desain format payload terenkripsi, serta rancangan antarmuka pengguna. Perancangan tidak hanya mempertimbangkan fungsi, tetapi juga mempertimbangkan usability agar sistem tetap mudah dipakai.

Tahap implementasi dilakukan paralel antara backend dan frontend. Backend berfokus pada manajemen koneksi WebSocket, room lifecycle, dan relay ciphertext. Frontend berfokus pada implementasi kriptografi di browser, pengelolaan lampiran terenkripsi, serta pengalaman pengguna pada saat join room dan berkomunikasi.

Tahap berikutnya adalah pengujian dan evaluasi. Pengujian mencakup pengiriman pesan, pengiriman lampiran, validasi batas ukuran file, uji dekripsi lintas pengguna, serta verifikasi bahwa server tidak menampilkan plaintext. Evaluasi dilakukan dengan membandingkan hasil implementasi terhadap tujuan awal penelitian, kemudian dituangkan dalam bentuk rekomendasi pengembangan lanjutan.

## BAB II PROJECT REPORT

### 2.1. Metode Pengembangan Perangkat Lunak
Penelitian ini menggunakan metode Waterfall karena menuntut tahapan yang sistematis, terdokumentasi, dan mudah ditelusuri kembali dalam proses penulisan ilmiah. Model Waterfall sesuai untuk konteks skripsi karena setiap tahap menghasilkan artefak yang jelas sebelum melanjutkan ke tahap berikutnya. Dengan demikian, proses penelitian dapat dikontrol dari sisi kualitas maupun ketertelusuran keputusan teknis.

Pada tahap analisis, fokus utama adalah merumuskan kebutuhan keamanan komunikasi tender dan mendefinisikan batasan sistem. Hasil tahap ini mencakup identifikasi aset sensitif, aktor sistem, kebutuhan fungsional, kebutuhan non-fungsional, serta skenario ancaman dasar.

Tahap perancangan kemudian menerjemahkan kebutuhan tersebut ke dalam desain teknis. Pada tahap ini diputuskan penggunaan WebSocket untuk komunikasi real-time, penggunaan AES-GCM pada sisi klien untuk enkripsi payload, dan penggunaan room hash sebagai basis pembentukan kunci sesi. Tahap desain juga mencakup rancangan struktur pesan, alur lifecycle room, dan desain UI.

Tahap implementasi dilakukan dengan membangun server relay dan aplikasi klien berbasis browser. Seluruh fungsi enkripsi-dekripsi ditempatkan di sisi klien sesuai prinsip E2EE. Setelah implementasi inti selesai, tahap pengujian dilakukan untuk memastikan fungsi berjalan benar, stabil, dan sesuai kebutuhan keamanan dasar. Tahap akhir adalah evaluasi hasil, termasuk identifikasi keterbatasan dan peluang peningkatan.

### 2.2. Tahap Pengembangan Perangkat Lunak
Bagian ini memaparkan proses pengembangan secara teknis untuk menunjukkan bagaimana konsep E2EE diterapkan menjadi sistem yang dapat digunakan.

#### 2.2.1 Analisis kebutuhan teknis
Analisis kebutuhan teknis diawali dengan pemetaan alur komunikasi tender. Dari pemetaan tersebut, diketahui bahwa sistem harus menangani dua jenis data utama: pesan teks dan lampiran dokumen. Keduanya diperlakukan sebagai data sensitif, sehingga kebutuhan kriptografi tidak boleh terbatas pada pesan teks saja.

Kebutuhan sistem dirumuskan agar mampu mendukung komunikasi real-time dalam room terisolasi, membatasi ukuran lampiran, serta menghapus data sesi ketika room tidak aktif. Dari sisi non-fungsional, sistem dituntut tetap responsif, mudah digunakan, dan memiliki model kepercayaan yang menempatkan server sebagai relay, bukan pemegang isi data.

#### 2.2.2 Desain arsitektur dan alur data
Arsitektur sistem menggunakan pendekatan thin-server dan crypto-centric client. Server hanya menangani konektivitas, validasi format dasar, serta relay payload antar anggota room. Klien menangani fungsi yang berhubungan langsung dengan data sensitif, yakni pembentukan kunci, enkripsi, dekripsi, serta rendering hasil dekripsi.

Untuk pesan teks, alur dimulai dari input pengguna, dilanjutkan dengan pembuatan IV acak, enkripsi menggunakan AES-GCM, pengiriman ciphertext melalui WebSocket, lalu dekripsi pada klien penerima. Untuk lampiran, alurnya diperluas dengan enkripsi metadata file dan isi file biner, kemudian keduanya dikirim sebagai paket terenkripsi. Klien penerima mendekripsi metadata dan isi file sebelum menampilkan preview.

Desain ini memastikan bahwa di setiap titik transit jaringan, data berada dalam bentuk terenkripsi. Server tidak memiliki langkah proses yang mengharuskan data dikonversi ke plaintext.

#### 2.2.3 Implementasi kriptografi
Implementasi kriptografi dilakukan menggunakan Web Crypto API yang tersedia pada browser modern. Algoritma yang digunakan adalah AES-GCM karena mendukung kerahasiaan dan autentikasi integritas dalam satu mode operasi. Setiap payload dienkripsi dengan IV acak untuk mencegah pola ciphertext berulang.

Kunci enkripsi dibentuk di sisi klien berdasarkan room hash. Dalam implementasi prototipe ini, room hash menjadi shared secret yang digunakan anggota room untuk melakukan enkripsi dan dekripsi. Payload hasil enkripsi dikodekan ke format base64 agar dapat dikirim aman melalui struktur JSON event WebSocket.

Penerapan enkripsi tidak hanya pada isi pesan, tetapi juga metadata lampiran. Ini merupakan poin penting karena metadata sering kali menyimpan konteks sensitif yang dapat membuka informasi bisnis walaupun isi file sudah terenkripsi.

#### 2.2.4 Implementasi backend
Backend dibangun menggunakan Node.js dengan server HTTP dan WebSocket. Fungsi utamanya adalah menerima koneksi klien, memvalidasi event join room, memproses event relay untuk pesan maupun file, serta mengelola status room aktif.

Salah satu komponen penting backend adalah room lifecycle cleaner. Ketika seluruh anggota room keluar, server melakukan pembersihan cache room dan menghapus room dari memori. Mekanisme ini selaras dengan kebutuhan komunikasi tender yang bersifat sesi dan tidak memerlukan retensi permanen di server.

Backend juga menyediakan logging berbasis digest ciphertext untuk observasi operasional. Dengan pendekatan ini, administrator tetap dapat memantau aktivitas teknis sistem tanpa mengorbankan kerahasiaan isi komunikasi.

#### 2.2.5 Implementasi frontend
Frontend dirancang dengan prinsip secure-by-default namun tetap mempertahankan pengalaman pengguna yang sederhana. Pengguna dapat membuat hash room atau bergabung dengan hash yang sudah ada. Setelah masuk room, pengguna dapat mengirim pesan terenkripsi dan lampiran terenkripsi melalui antarmuka yang ringkas.

Pada sisi lampiran, frontend melakukan validasi ukuran file maksimum 20MB sebelum proses enkripsi. Jika file valid, metadata dan isi file dienkripsi secara terpisah, lalu dikirim sebagai payload terenkripsi. Di sisi penerima, hasil dekripsi ditampilkan melalui viewer di web agar kontrol dokumen tetap lebih ketat.

Frontend juga menampilkan indikator status E2EE aktif untuk memberikan kejelasan kepada pengguna bahwa data yang dikirimkan telah diproses dengan mekanisme enkripsi ujung ke ujung.

#### 2.2.6 Pengujian fungsional
Pengujian fungsional dilakukan dengan skenario yang merepresentasikan kondisi penggunaan nyata. Pada skenario join room, sistem harus menerima hash valid dan menolak hash tidak valid. Pada skenario chat, pesan harus terkirim dalam bentuk terenkripsi dan terbaca benar hanya pada klien dengan kunci yang sesuai.

Untuk skenario lampiran, pengujian mencakup file di bawah batas 20MB dan file di atas batas. Sistem dinyatakan sesuai jika file valid dapat dikirim serta dipreview setelah didekripsi, sementara file melebihi batas ditolak dengan notifikasi yang jelas. Skenario akhir menguji lifecycle room, yaitu memastikan room dipurge ketika anggota terakhir keluar.

Hasil pengujian menunjukkan fungsi utama berjalan sesuai tujuan: komunikasi real-time tetap tercapai, enkripsi berjalan di klien, dan kontrol sesi room berfungsi.

#### 2.2.7 Pengujian keamanan dasar
Pengujian keamanan dasar difokuskan pada validasi klaim E2EE. Verifikasi pertama dilakukan melalui observasi server log untuk memastikan tidak ada plaintext yang tampil. Verifikasi kedua dilakukan dengan skenario mismatch key, yakni mencoba membaca payload dengan hash room yang berbeda. Pada kondisi ini, dekripsi gagal sebagaimana diharapkan.

Verifikasi ketiga adalah pengujian penghapusan data sesi. Setelah semua anggota keluar, server menandai room kosong, melakukan purge cache, dan menghapus room dari memori aktif. Hasil ini menunjukkan bahwa mekanisme minimisasi data residu berjalan sesuai desain.

Meskipun demikian, penelitian juga mencatat bahwa keamanan endpoint pengguna tetap menjadi faktor eksternal yang perlu diperhatikan. E2EE melindungi data saat transit dan relay, tetapi tidak sepenuhnya meniadakan risiko pada perangkat klien yang telah terkompromi.

#### 2.2.8 Evaluasi hasil implementasi
Evaluasi hasil implementasi menunjukkan bahwa tujuan inti penelitian telah tercapai. Sistem mampu menjalankan komunikasi real-time terenkripsi, melindungi metadata lampiran, dan membatasi paparan data di server. Dari sudut pandang rekayasa perangkat lunak, arsitektur pemisahan peran klien-server yang diterapkan terbukti efektif untuk prototipe.

Namun, evaluasi juga menemukan ruang pengembangan. Untuk skala produksi, sistem perlu ditingkatkan pada aspek manajemen identitas, pertukaran kunci modern, serta kontrol keamanan browser yang lebih ketat. Selain itu, tata kelola operasional seperti audit metadata non-sensitif dan SOP pengguna perlu dipersiapkan agar penerapan di organisasi berjalan konsisten.

Secara keseluruhan, implementasi saat ini dapat dinilai sebagai baseline yang kuat: cukup matang untuk pembuktian akademik, tetapi tetap membuka peluang penguatan menuju sistem enterprise-grade.

#### 2.2.9 Kontribusi penelitian
Kontribusi utama penelitian ini terletak pada pembuktian bahwa E2EE dapat diterapkan secara praktis pada aplikasi web untuk skenario tender bisnis yang sensitif. Penelitian ini juga menegaskan pentingnya enkripsi metadata lampiran, bukan hanya isi dokumen, sebagai bagian dari strategi privasi yang lebih menyeluruh.

Selain itu, penelitian memperkenalkan mekanisme lifecycle room dengan auto-purge sebagai pendekatan minimisasi jejak data pada server. Kontribusi ini relevan untuk organisasi yang membutuhkan komunikasi sementara dengan risiko paparan data serendah mungkin.

Pada level metodologis, penelitian menyediakan alur kerja yang dapat direplikasi oleh penelitian lanjutan, baik untuk pengembangan fitur keamanan tingkat lanjut maupun untuk adaptasi pada domain bisnis lain yang memiliki kebutuhan kerahasiaan tinggi.

## BAB III PENUTUP

### 3.1. Kesimpulan
Penelitian ini berhasil merancang dan mengimplementasikan sistem chat berbasis End-to-End Encryption untuk mendukung kerahasiaan dokumen penawaran harga pada proses tender bisnis. Implementasi membuktikan bahwa mekanisme komunikasi aman dapat dijalankan pada platform web tanpa menurunkan karakter real-time yang dibutuhkan proses koordinasi.

Hasil penting dari penelitian ini adalah terwujudnya model relay-only server, yaitu server tidak memiliki akses terhadap isi pesan maupun lampiran karena seluruh proses enkripsi dan dekripsi dilakukan di sisi klien. Penelitian juga menunjukkan bahwa perlindungan metadata lampiran, khususnya nama file, memiliki peran penting dalam mencegah kebocoran konteks bisnis.

Mekanisme pembatasan ukuran file dan auto-purge room memperkuat aspek operasional dan keamanan sekaligus. Dengan demikian, sistem tidak hanya aman dari sisi kriptografi, tetapi juga lebih terkontrol dari sisi lifecycle data. Secara umum, prototipe telah memenuhi tujuan penelitian dan layak dijadikan fondasi pengembangan lebih lanjut.

### 3.2. Saran
Untuk pengembangan selanjutnya, sistem disarankan beralih dari model shared room hash menuju mekanisme pertukaran kunci modern seperti ECDH atau X25519 agar mendukung forward secrecy. Peningkatan ini penting untuk mengurangi dampak kompromi kunci jangka panjang.

Pada sisi tata kelola akses, integrasi autentikasi berbasis identitas organisasi perlu diprioritaskan agar kontrol pengguna lebih kuat. Dengan autentikasi formal, proses audit dan pembatasan hak akses menjadi lebih terstruktur, terutama pada lingkungan tender yang melibatkan banyak peran.

Pada sisi operasional keamanan, sistem disarankan menambahkan kebijakan browser yang lebih ketat, monitoring anomali koneksi room, serta audit trail metadata non-sensitif. Penelitian lanjutan juga dapat menambahkan evaluasi kuantitatif seperti pengukuran latensi, throughput, dan analisis performa enkripsi terhadap berbagai ukuran file.

Dengan penguatan tersebut, sistem yang saat ini berada pada tahap prototipe akademik dapat berkembang menjadi platform komunikasi tender yang lebih andal, aman, dan siap diterapkan pada skenario bisnis nyata.

---

Catatan: Dokumen ini tetap mengikuti struktur BAB yang diminta. Untuk finalisasi skripsi, disarankan menambahkan daftar pustaka ilmiah, diagram arsitektur, diagram alir proses enkripsi-dekripsi, tabel hasil uji, dan lampiran implementasi sesuai pedoman kampus.
