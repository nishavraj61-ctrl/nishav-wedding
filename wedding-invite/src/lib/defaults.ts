import type { InvitationData } from '../types/invitation';
import { emptyTraditional } from './traditional';

/**
 * Starting content (placeholders). Once Firebase is connected, the real values
 * live in Firestore and are edited from /admin. Anything left empty here is
 * shown to guests as "to be announced".
 */
export const DEFAULT_INVITATION: InvitationData = {
  groomNe: 'निशव गिरी',
  groomEn: 'NISHAV GIRI',
  brideNe: 'अंकिता खड्का',
  brideEn: 'ANKITA KHADKA',
  groomFamilyNe: '',
  groomFamilyEn: '',
  brideFamilyNe: '',
  brideFamilyEn: '',
  greeting: '॥ श्री गणेशाय नमः ॥',
  headingNe: 'शुभ विवाह',
  headingEn: 'Wedding Invitation',
  heroMessageNe: 'हाम्रो जीवनको नयाँ यात्राको शुभारम्भमा तपाईंको आशीर्वाद चाहन्छौं।',
  heroMessageEn: 'We humbly seek your blessings as we begin our journey together.',
  messageNe:
    'परमपिता परमेश्वरको कृपा र गुरुजनहरूको आशीर्वादले हाम्रो शुभ विवाह सम्पन्न हुन गइरहेको छ। यस आनन्दमय घडीमा सपरिवार उपस्थित भई नवदम्पतीलाई आशीर्वाद दिनुहुन हार्दिक अनुरोध गर्दछौं। तपाईंको उपस्थितिले हाम्रो खुशी पूर्ण हुनेछ।',
  messageEn:
    'With the grace of the Almighty and the blessings of our elders, we joyfully invite you and your family to celebrate our wedding. Your presence and blessings will make our special day complete.',
  events: [
    {
      id: 'wedding',
      titleNe: 'शुभ विवाह',
      titleEn: 'Wedding Ceremony',
      bsYear: 2084,
      bsMonth: 1,
      bsDay: 26,
      bsDateNe: 'वैशाख २६, २०८४',
      bsDateEn: 'Baisakh 26, 2084',
      adDate: '',
      ceremonyTime: '',
      lagnaNe: '',
      lagnaEn: '',
      venueNe: '',
      venueEn: '',
      addressNe: '',
      addressEn: '',
      mapUrl: '',
    },
    {
      id: 'reception',
      titleNe: 'स्वागत भोज',
      titleEn: 'Reception',
      bsYear: 0,
      bsMonth: 0,
      bsDay: 0,
      bsDateNe: '',
      bsDateEn: '',
      adDate: '',
      ceremonyTime: '',
      lagnaNe: '',
      lagnaEn: '',
      venueNe: '',
      venueEn: '',
      addressNe: '',
      addressEn: '',
      mapUrl: '',
    },
  ],
  blessings: [
    {
      id: 'b1',
      nameNe: 'रामकृष्ण गिरी',
      nameEn: 'Ramkrishna Giri',
      relationNe: 'काका',
      relationEn: 'Uncle',
      groupNe: 'परिवार',
      groupEn: 'Family',
      messageNe:
        'नयाँ जीवनको यात्रामा तपाईंहरू दुवैलाई सुख, शान्ति र समृद्धिको हार्दिक शुभकामना। सधैं एक-अर्काको साथ र सम्मान गर्दै अगाडि बढ्नू।',
      messageEn:
        'Heartfelt wishes for happiness, peace and prosperity as you begin this new journey. May you always walk ahead together, with love and respect.',
      photo: '',
    },
  ],
  countdownEventId: 'wedding',
  contactName: '',
  contactPhone: '',
  photos: { couple: '', groom: '', bride: '' },
  fonts: { name: 'tiro', heading: 'tiro', body: 'mukta' },
  traditionalInvitation: emptyTraditional(),
};
