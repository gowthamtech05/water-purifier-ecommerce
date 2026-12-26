const groups = [
  {
    category: "Water Purifier",
    items: [
      ["AquaPure RO+UV 8L", 12999, 8999],
      ["AquaPure RO+UF 7L", 9999, 6999],
      ["CrystalClear RO 10L", 15999, 11299],
      ["PureFlow Copper RO 8L", 14999, 10499],
      ["HydroMax RO+UV+UF 10L", 18999, 13499],
      ["AquaFresh UV 7L", 7999, 5499],
      ["PureLife Gravity 15L", 3999, 2699],
      ["SmartWater Alkaline RO 8L", 21999, 15999],
      ["EcoPure UF 10L", 6499, 4499],
      ["AquaGuard RO 12L", 16999, 11999],
    ],
  },
  {
    category: "Water Dispenser",
    items: [
      ["Hot and Cold Floor Dispenser", 8999, 6299],
      ["Tabletop Water Dispenser", 4999, 3499],
      ["Bottom Loading Dispenser", 11999, 8499],
      ["Hot Water Dispenser", 3999, 2799],
      ["Cold Water Dispenser", 5999, 4199],
      ["Three Tap Water Dispenser", 9999, 6999],
      ["Stainless Steel Dispenser", 7499, 5199],
      ["Commercial Water Dispenser", 14999, 10999],
      ["Mini Office Dispenser", 6499, 4499],
      ["Bottleless Water Dispenser", 17999, 12999],
    ],
  },
  {
    category: "Water Pump",
    items: [
      ["RO Booster Pump 75 GPD", 1899, 1299],
      ["RO Booster Pump 100 GPD", 2299, 1599],
      ["RO Booster Pump 150 GPD", 2999, 2099],
      ["Domestic Pressure Pump", 3499, 2499],
      ["Automatic Water Pump", 4299, 2999],
      ["High Pressure RO Pump", 3899, 2699],
      ["Mini Water Transfer Pump", 1599, 1099],
      ["Commercial RO Pump", 7999, 5799],
      ["24V RO Pump Adapter Set", 999, 699],
      ["Low Noise Booster Pump", 2799, 1949],
    ],
  },
  {
    category: "Filter",
    items: [
      ["Sediment Filter 10 Inch", 299, 199],
      ["GAC Carbon Filter", 499, 349],
      ["CTO Carbon Filter", 549, 379],
      ["RO Membrane 75 GPD", 1499, 1049],
      ["RO Membrane 100 GPD", 1899, 1349],
      ["UF Membrane Filter", 899, 629],
      ["UV Lamp 11W", 799, 549],
      ["Alkaline Filter Cartridge", 999, 699],
      ["Mineral Filter Cartridge", 899, 629],
      ["Inline Sediment Filter", 399, 279],
    ],
  },
  {
    category: "Spare Parts",
    items: [
      ["RO Filter Housing", 399, 279],
      ["Water Purifier Faucet", 249, 169],
      ["SMPS Power Supply 24V", 699, 489],
      ["Float Switch", 199, 129],
      ["Flow Restrictor", 149, 99],
      ["RO Pipe Set 5 Metres", 299, 199],
      ["Solenoid Valve 24V", 499, 349],
      ["TDS Controller", 599, 419],
      ["Water Level Sensor", 349, 239],
      ["Filter Housing Spanner", 149, 99],
    ],
  },
];

const categoryImages = {
  "Water Purifier": [
    "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600",
    "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=600",
    "https://images.unsplash.com/photo-1606166187734-a4cb74079037?w=600",
  ],

  "Water Dispenser": [
    "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=600",
    "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600",
  ],

  "Water Pump": [
    "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=600",
    "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600",
  ],

  Filter: [
    "https://images.unsplash.com/photo-1585832770485-e68a5dbfad52?w=600",
    "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=600",
  ],

  "Spare Parts": [
    "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600",
    "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=600",
  ],
};

const products = groups.flatMap((group) => {
  const images = categoryImages[group.category] || [];

  return group.items.map(([name, retailPrice, dealerPrice], index) => ({
    name,
    category: group.category,
    description: `${name} for domestic and commercial water purification systems.`,
    image: images[index % images.length],
    retailPrice,
    dealerPrice,
    stock: 25,
  }));
});

export default products;