// Source-controlled vector artwork. All coordinates use the same 200 × 200 view box.
export const ink='#282139', paper='#fff9ed', coral='#fb855d', violet='#beb1f7', honey='#ffca60';
export const artwork = {
  phone: <g>
    <rect x="41" y="9" width="122" height="185" rx="22" fill={ink}/>
    <rect x="35" y="4" width="122" height="184" rx="22" fill={paper}/>
    <path d="M78 21h35M86 171h20"/>
    <rect x="55" y="55" width="82" height="78" rx="15" fill={coral}/>
    <path d="M75 94h42m-18 -18 18 18-18 18"/>
  </g>,
  router: <g>
    <path d="M29 119V54m142 65V54M59 52Q100 11 141 52M79 73Q100 52 121 73"/>
    <circle cx="100" cy="90" r="3" fill={ink}/>
    <rect x="9" y="121" width="182" height="61" rx="16" fill={ink}/>
    <rect x="9" y="111" width="182" height="61" rx="16" fill={coral}/>
    <path d="M30 141h43m55 0h2m25 0h2"/>
  </g>,
  server: <g>{[12,73,134].map(y=><g key={y} transform={'translate(0 '+y+')'}>
    <rect x="16" y="5" width="168" height="51" rx="11" fill={ink}/>
    <rect x="16" width="168" height="51" rx="11" fill={violet}/>
    <circle cx="43" cy="25" r="7" fill={paper} strokeWidth="4"/>
    <path d="M113 25h45"/>
  </g>)}</g>,
  packet:<g>
    <rect x="10" y="34" width="180" height="132" rx="19" fill={coral}/>
    <path d="M18 47l82 65 82-65M16 153l58-58m110 58-58-58"/>
  </g>,
  plant:<g>
    <path d="M100 146V72"/>
    <path d="M99 89Q15 99 13 15Q96 12 99 89Z" fill={honey}/>
    <path d="M100 120Q105 41 185 46Q179 126 100 120Z" fill={violet}/>
    <path d="M99 89L49 48M100 120l52-43"/>
    <path d="M47 145h106l-17 46H64Z" fill={coral}/>
    <rect x="38" y="132" width="124" height="22" rx="7" fill={paper}/>
  </g>,
  sun:<g>
    {Array.from({length:12},(_,i)=><path key={i} transform={'rotate('+i*30+' 100 100)'} d="M100 7v21"/>)}
    <circle cx="100" cy="100" r="49" fill={honey}/>
    <path d="M74 95q5-16 19-19" stroke={paper}/>
  </g>,
  roots:<g>
    <path d="M100 9v61M18 64h164" strokeWidth="11"/>
    <path d="M101 64q-23 32-55 43l-21 41m21-41 5 52M100 64l29 36 50 12m-50-12 12 55 24 23M100 64l-7 68-29 51m29-51 18 50" stroke="#9b4934" strokeWidth="9"/>
    <path d="M100 48Q59 52 57 14Q95 10 100 48Z" fill={coral}/>
  </g>,
  water:<g>
    <path d="M100 8C85 45 36 83 36 126a64 64 0 0 0 128 0C164 83 115 45 100 8Z" fill={violet}/>
    <path d="M62 123q-2 22 20 35" stroke={paper} strokeWidth="12"/>
  </g>,
  shape:<g><rect x="14" y="34" width="172" height="132" rx="26" fill={paper}/>
    <path d="M52 83h96M52 117h58" strokeWidth="10"/></g>,
  arrow:<path d="M16 100h168m-32-30 32 30-32 30"/>,
  connector:<path d="M12 100h176" strokeDasharray="12 15"/>,
};
export type Glyph=keyof typeof artwork;
export function GlyphArt({name}:{name:Glyph}) {
  return <g stroke={ink} fill="none" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
    {artwork[name]}
  </g>;
}
