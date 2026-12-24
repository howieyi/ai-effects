import { world } from './world'
import { guilin } from './guilin'
import { fuji } from './fuji'
import { canyon } from './canyon'

export const destinations = [
  {
    id: 'alpine',
    label: '高山湖',
    build: world,
    fog: 0xc6ddea,
    density: 0.00068,
    water: 0x007b86,
    horizon: 0xecf2f8,
    zenith: 0x357fc0,
    clouds: 0.51,
    sun: 0xffe0b2,
    power: 3.05,
    ambient: 0xe4f4ff,
  },
  {
    id: 'fuji',
    label: '日本 · 富士山',
    build: fuji,
    fog: 0xf0dedf,
    density: 0.00043,
    water: 0x297798,
    horizon: 0xffe5dd,
    zenith: 0x5996d5,
    clouds: 0.58,
    sun: 0xffdbbb,
    power: 2.95,
    ambient: 0xfff3fc,
  },
  {
    id: 'guilin',
    label: '中国 · 桂林漓江',
    build: guilin,
    fog: 0xdce8df,
    density: 0.00135,
    water: 0x167267,
    horizon: 0xfff4da,
    zenith: 0x7aabb8,
    clouds: 0.43,
    sun: 0xffe2b7,
    power: 2.15,
    ambient: 0xeaf5ef,
  },
  {
    id: 'canyon',
    label: '美国 · 大峡谷',
    build: canyon,
    fog: 0xf6bc94,
    density: 0.00065,
    water: 0x256c69,
    horizon: 0xffba7a,
    zenith: 0x5769a2,
    clouds: 0.55,
    sun: 0xffb273,
    power: 3.6,
    ambient: 0xffe7de,
  },
]
export type Destination = (typeof destinations)[number]
