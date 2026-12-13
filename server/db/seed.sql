-- Data awal sesuai flyer RTR + stok armada + daftar supir. Aman dijalankan berulang.
INSERT INTO car_models (slug,name,category,seats,fuel,base_price,price_unit,driver_required,driver_included,image_url,tag,description,features,sort_order) VALUES
 ('avanza-veloz','Avanza Veloz Facelift','MPV',7,'Bensin',350000,'per_day',false,false,'/images/avanza-veloz.png','Pilihan keluarga','Nyaman untuk perjalanan keluarga dan aktivitas harian.',ARRAY['Lepas kunci / Driver','7 Seater','AC','Bluetooth Audio'],1),
 ('avanza-all-new','Avanza All New','MPV',7,'Bensin',375000,'per_day',false,false,'/images/avanza-all-new.png','Favorit pelanggan','Kabin lega dan fleksibel untuk perjalanan dalam maupun luar kota.',ARRAY['Lepas kunci / Driver','Manual / Matic','7 Seater','AC','Bluetooth Audio'],2),
 ('calya','Calya Facelift','City Car',7,'Bensin',300000,'per_day',false,false,'/images/calya.png','Hemat','Pilihan ekonomis untuk mobilitas sehari-hari.',ARRAY['Lepas kunci / Driver','7 Seater','AC','Bluetooth Audio'],3),
 ('innova-reborn','Innova Reborn','Premium MPV',7,'Diesel',550000,'per_day',false,false,'/images/innova-reborn.png','Lebih premium','Ruang kabin luas untuk perjalanan bisnis dan keluarga.',ARRAY['Lepas kunci / Driver','7 Seater','AC','Bluetooth Audio'],4),
 ('hiace','Hiace Premio / Commuter','Minibus',15,'Diesel',NULL,'per_trip',true,true,'/images/hiace.png','Rombongan','Ideal untuk rombongan, wisata, dan perjalanan bersama.',ARRAY['Harga sudah include BBM & Supir','TV Bluetooth Karaoke','13-15 Seater','Full Pelayanan'],5)
ON CONFLICT (slug) DO NOTHING;

-- Stok: calya manual 2 | reborn matic 4 | avanza matic 2 + manual 1 | veloz matic 1 | hiace 1
INSERT INTO car_units (model_id,label,transmission)
SELECT m.id, v.label, v.t::transmission_type
FROM (VALUES
 ('calya','CALYA-M-1','manual'),('calya','CALYA-M-2','manual'),
 ('innova-reborn','REBORN-A-1','automatic'),('innova-reborn','REBORN-A-2','automatic'),
 ('innova-reborn','REBORN-A-3','automatic'),('innova-reborn','REBORN-A-4','automatic'),
 ('avanza-all-new','AVANZA-A-1','automatic'),('avanza-all-new','AVANZA-A-2','automatic'),
 ('avanza-all-new','AVANZA-M-1','manual'),
 ('avanza-veloz','VELOZ-A-1','automatic'),
 ('hiace','HIACE-M-1','manual')
) AS v(slug,label,t) JOIN car_models m ON m.slug = v.slug
ON CONFLICT (label) DO NOTHING;

INSERT INTO drivers (name) VALUES ('Izzad'),('Arjuna'),('Rafiq'),('Yusuf'),('Zulham'),('Bahri'),('Ahmad'),('Ricky'),('Ucok'),('Galuh')
ON CONFLICT (name) DO NOTHING;

INSERT INTO driver_fees (area,fee_per_12h) VALUES ('in_city',150000),('out_city',200000) ON CONFLICT (area) DO NOTHING;

INSERT INTO service_terms (service,title,duration_hours,requirements,penalty_notes) VALUES
 ('self_drive','Lepas Kunci',24,
   ARRAY['KTP asli penyewa','Jaminan sepeda motor','Jika tidak ada sepeda motor: wajib deposit','Pemakaian 24 jam'],
   'Segala kerusakan wajib dipertanggungjawabkan penyewa. Keterlambatan pengembalian dan pelanggaran dikenakan denda sesuai ketentuan RTR.'),
 ('with_driver','Dengan Sopir (Pelayanan)',12,
   ARRAY['NIK KTP penyewa','Pemakaian 12 jam per hari'],
   'Segala kerusakan wajib dipertanggungjawabkan. Biaya sopir ditambahkan: dalam kota atau luar kota.')
ON CONFLICT (service) DO NOTHING;

INSERT INTO site_settings (key,value) VALUES
 ('brand','RTR — Ramz Tour Rentcar'),('city','Medan, Sumatera Utara'),
 ('whatsapp_number','6282162503778'),('phone_display','0821-6250-3778'),
 ('instagram','RTR_rentcar_medan'),('tiktok','RTR_ rentcar medan'),
 ('address',''),('opening_hours',''),('maps_url','')
ON CONFLICT (key) DO NOTHING;
