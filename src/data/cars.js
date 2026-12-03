export const cars = [
  {
    id: "avanza-veloz",
    name: "Avanza Veloz Facelift",
    category: "MPV",
    price: 350000,
    seats: 7,
    transmission: "Manual",
    fuel: "Bensin",
    image: "/images/avanza-veloz.png",
    tag: "Pilihan keluarga",
    description: "Nyaman untuk perjalanan keluarga dan aktivitas harian."
  },
  {
    id: "avanza-all-new",
    name: "Avanza All New",
    category: "MPV",
    price: 375000,
    seats: 7,
    transmission: "Manual / Matic",
    fuel: "Bensin",
    image: "/images/avanza-all-new.png",
    tag: "Favorit pelanggan",
    description: "Kabin lega dan fleksibel untuk perjalanan dalam maupun luar kota."
  },
  {
    id: "calya",
    name: "Calya Facelift",
    category: "City Car",
    price: 300000,
    seats: 7,
    transmission: "Manual",
    fuel: "Bensin",
    image: "/images/calya.png",
    tag: "Hemat",
    description: "Pilihan ekonomis untuk mobilitas sehari-hari."
  },
  {
    id: "innova-reborn",
    name: "Innova Reborn",
    category: "Premium MPV",
    price: 550000,
    seats: 7,
    transmission: "Manual / Matic",
    fuel: "Diesel",
    image: "/images/innova-reborn.png",
    tag: "Lebih premium",
    description: "Ruang kabin luas untuk perjalanan bisnis dan keluarga."
  },
  {
    id: "hiace",
    name: "Hiace Premio / Commuter",
    category: "Minibus",
    price: null,
    seats: 15,
    transmission: "Manual",
    fuel: "Diesel",
    image: "/images/hiace.png",
    tag: "Rombongan",
    description: "Ideal untuk rombongan, wisata, dan perjalanan bersama."
  }
];

export const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(value);
