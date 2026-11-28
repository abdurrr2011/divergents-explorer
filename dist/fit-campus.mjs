// Campus facts used only for the listed programmes. Checked 2026-11-28.
const parkville = {
  setting: 'city',
  note: 'The Parkville campus is just north of central Melbourne.',
  url: 'https://services.unimelb.edu.au/venuehire/contact'
};
const clearWaterBay = {
  setting: 'campus',
  note: 'The Clear Water Bay campus overlooks the coast on the Sai Kung Peninsula.',
  url: 'https://hkust.edu.hk/visit'
};
const yunnanGarden = {
  setting: 'campus',
  note: 'The Yunnan Garden residential campus is in western Singapore.',
  url: 'https://www.ntu.edu.sg/conic/contact-us'
};

export const fitCampuses = {
  'aw-p-melb-science': parkville, 'aw-p-melb-commerce': parkville, 'wm-p-melb-data': parkville,
  'aw-p-hkust-bibu': clearWaterBay, 'aw-p-hkust-maec': clearWaterBay, 'aw-p-hkust-dsct': clearWaterBay,
  'exp-aw-p-ntu': yunnanGarden, 'wm-p-ntu-data': yunnanGarden
};
