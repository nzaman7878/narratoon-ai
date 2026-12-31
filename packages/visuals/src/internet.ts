export const fps = 30;
export const slot = 80;
export const variants = ['en', 'hi', 'roman', 'mixed'] as const;
export type Variant = typeof variants[number];
export const voiceFor = (v: Variant) => v === 'mixed' ? 'roman' : v;
export type Cue = {start: number; end: number};

// English, Hindi, Roman Hinglish, mixed Hinglish and Hindi phonetic overrides.
// A slash separates the two caption lines. Each group of three is one scene.
export const lines = [
  ['Maya taps a link/on her phone.', 'माया फ़ोन पर/एक लिंक खोलती है।', 'Maya phone par/link kholti hai.', 'माया phone पर/link खोलती है।', 'माया फ़ोन पर लिंक खोलती है।'],
  ['A web page appears/in two seconds.', 'दो सेकंड में/पन्ना खुल जाता है।', '2 seconds mein/page khul jaata hai.', '2 seconds में/page खुल जाता है।', 'दो सेकंड्स में पेज खुल जाता है।'],
  ['How did it get there?', 'यह वहाँ कैसे पहुँचा?', 'Ye page aaya kaise?', 'ये page आया कैसे?', 'ये पेज आया कैसे?'],

  ['The browser reads/the site name.', 'ब्राउज़र साइट का/नाम पढ़ता है।', 'Browser site ka/naam padhta hai.', 'Browser site का/नाम पढ़ता है।', 'ब्राउज़र साइट का नाम पढ़ता है।'],
  ['It asks DNS for/an address.', 'वह डीएनएस से/पता पूछता है।', 'Woh DNS se/address poochta hai.', 'वह DNS से/address पूछता है।', 'वह डी एन एस से ऐड्रेस पूछता है।'],
  ['DNS returns/an IP address.', 'डीएनएस एक/आईपी पता देता है।', 'DNS ek IP/address deta hai.', 'DNS एक IP/address देता है।', 'डी एन एस एक आई पी ऐड्रेस देता है।'],

  ['The phone sends/a request.', 'फ़ोन एक/अनुरोध भेजता है।', 'Phone ek request/bhejta hai.', 'Phone एक request/भेजता है।', 'फ़ोन एक रिक्वेस्ट भेजता है।'],
  ['It travels over Wi-Fi', 'यह वाई-फ़ाई से', 'Ye Wi-Fi ke zariye', 'ये Wi-Fi के ज़रिए', 'ये वाई फ़ाई के ज़रिए'],
  ['to the router at home.', 'घर के राउटर तक/पहुँचता है।', 'ghar ke router/tak jaati hai.', 'घर के router/तक जाती है।', 'घर के राउटर तक जाती है।'],

  ['The router forwards/the data', 'राउटर यह जानकारी', 'Router ye data', 'Router ये data', 'राउटर ये डेटा'],
  ['to the internet provider.', 'इंटरनेट सेवा प्रदाता/को भेजता है।', 'internet provider/ko bhejta hai.', 'internet provider/को भेजता है।', 'इंटरनेट प्रोवाइडर को भेजता है।'],
  ['Other routers pass it on.', 'बाकी राउटर इसे/आगे बढ़ाते हैं।', 'Aur routers ise/aage bhejte hain.', 'और routers इसे/आगे भेजते हैं।', 'और राउटर्स इसे आगे भेजते हैं।'],

  ['At the destination,', 'मंज़िल पर', 'Destination par', 'Destination पर', 'डेस्टिनेशन पर'],
  ['a server reads/the request.', 'सर्वर अनुरोध पढ़ता है।', 'server request/padhta hai.', 'server request/पढ़ता है।', 'सर्वर रिक्वेस्ट पढ़ता है।'],
  ['It finds the page/Maya asked for.', 'वह माया का माँगा हुआ/पन्ना ढूँढता है।', 'Woh Maya ka/page dhoondhta hai.', 'वह माया का/page ढूँढता है।', 'वह माया का पेज ढूँढता है।'],

  ['The reply travels/in small packets.', 'जवाब छोटे पैकेटों में/जाता है।', 'Reply chhote packets/mein jaata hai.', 'Reply छोटे packets/में जाता है।', 'रिप्लाई छोटे पैकेट्स में जाता है।'],
  ['Each carries part/of the data', 'हर पैकेट में/कुछ जानकारी', 'Har packet mein/thoda data', 'हर packet में/थोड़ा data', 'हर पैकेट में थोड़ा डेटा'],
  ['and a destination/address.', 'और मंज़िल का/पता होता है।', 'aur destination ka/address hota hai.', 'और destination का/address होता है।', 'और डेस्टिनेशन का ऐड्रेस होता है।'],

  ['Packets can take/different routes.', 'पैकेट अलग राहों से/आ सकते हैं।', 'Packets alag routes/le sakte hain.', 'Packets अलग routes/ले सकते हैं।', 'पैकेट्स अलग रूट्स ले सकते हैं।'],
  ['Some arrive/out of order.', 'कुछ आगे पीछे/पहुँचते हैं।', 'Kuch aage peechhe/pahunchte hain.', 'कुछ आगे पीछे/पहुँचते हैं।', 'कुछ आगे पीछे पहुँचते हैं।'],
  ['The phone puts/the data in order.', 'फ़ोन जानकारी को/क्रम में लगाता है।', 'Phone data ko/order mein lagata hai.', 'Phone data को/order में लगाता है।', 'फ़ोन डेटा को ऑर्डर में लगाता है।'],

  ['The browser builds/the page.', 'ब्राउज़र पन्ना बनाता है।', 'Browser page/banata hai.', 'Browser page/बनाता है।', 'ब्राउज़र पेज बनाता है।'],
  ['Text and pictures/appear.', 'लिखावट और चित्र/दिखते हैं।', 'Text aur photos/dikhte hain.', 'Text और photos/दिखते हैं।', 'टेक्स्ट और फ़ोटोज़ दिखते हैं।'],
  ['One tap. A trip/across the internet.', 'एक स्पर्श और/इंटरनेट का सफ़र।', 'Ek tap aur/internet ka safar.', 'एक tap और/internet का सफ़र।', 'एक टैप और इंटरनेट का सफ़र।'],
] as const;

export const duration = lines.length * slot;
export const manual = lines.map((_, i) => ({start: i*slot + 3, end: i*slot + 76}));
export function speech(v: Variant, i: number) {
  const line = lines[i]!;
  if (v === 'en') return line[0].replace('/', ' ').replace('DNS', 'D N S').replace('IP', 'I P');
  if (v === 'hi') return line[1].replace('/', ' ').replace('डीएनएस','डी एन एस').replace('आईपी','आई पी');
  return line[4];
}

export function validate(cues: Cue[]) {
  if (cues.length !== lines.length || cues.some(({start,end},i) =>
    !Number.isInteger(start) || !Number.isInteger(end) || start >= end ||
    start < i*slot || end > (i+1)*slot)) throw new Error('Invalid timing');
  return cues;
}
