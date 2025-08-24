import { DanceStyleDetail } from '@/types/danceLibrary.types'

export const hipHopDetail: DanceStyleDetail = {
  id: 'hip-hop',
  name: 'Hip Hop',
  description: 'Street dance culture and urban movement',
  backgroundColor: '#FF6B35',
  gradientColors: ['#FF6B35', '#F7931E'],
  imageUrl: 'https://images.squarespace-cdn.com/content/v1/5927ce5adb29d63a65e17cd1/1625249455710-88J0CYBH3FAQYVRTSMMV/_DSC2620.jpg',
  category: 'Street',
  difficulty: 'Intermediate',
  popularity: 95,
  tabs: [
    {
      id: 'origins',
      title: 'Origin & History',
      icon: 'history',
      content: {
        type: 'text',
        data: {
          title: 'The Birth of Hip Hop',
          description: 'A journey from the Bronx to global phenomenon',
          videoUrl: 'https://youtu.be/YGINCt7BIkA',
          videoEmbedUrl: 'https://www.youtube.com/embed/YGINCt7BIkA',
          sections: [
            {
              title: '🎵 Introduction',
              content: `Where it Began: 1520 Sedgwick Avenue, Bronx, 1973. DJ Kool Herc's legendary back-to-school party is widely credited as hip hop's birth.

The Bronx in the 1970s: Hit by urban renewal projects like the Cross-Bronx Expressway → displacement, poverty, gang violence. Communities responded with creativity, turning struggle into expression.

The Block Party Spirit: DJs blasting funk & soul, MCs hyping crowds, graffiti on the walls, dancers taking the floor. These parties became safe spaces for joy, unity, and cultural innovation.`
            },
            {
              title: '🌍 Cultural Origins & Community Roots',
              content: `DJ Kool Herc & the Breakbeat Revolution: Discovered dancers loved the "breaks." Innovated the Merry-Go-Round technique – looping breaks endlessly with two turntables. Dancers became known as B-boys/B-girls (Break-boys/girls).

The Four Pillars of Hip Hop:
• DJing – Extending the party
• MCing – Rhyming to move the crowd
• Breaking – Dance battles in the cypher
• Graffiti – Visual art claiming space

Afrika Bambaataa & Zulu Nation: Former gang leader turned DJ/organizer. Founded Universal Zulu Nation (1973) to channel aggression into creativity. Hip hop reframed as a tool for peace, unity, and youth empowerment.`
            },
            {
              title: '👑 Pioneers & Innovators',
              content: `DJ Kool Herc – Godfather of hip hop; invented the extended break.

Afrika Bambaataa – Defined hip hop's cultural elements; community builder.

Grandmaster Flash – Master of mixing/scratching; innovator of the "quick-mix" and "clock theory"; made hip hop socially conscious (The Message).

Dance Innovators:
Breaking (NYC): Inspired by James Brown's Get on the Good Foot. Early names: Aquaboogie, Trixie, Sasa, Crazy Legs (Rock Steady Crew). Rock Steady Crew (1977): Elevated breaking globally, appeared in Flashdance and Wild Style.

Funk Styles (West Coast): Don Campbell & The Lockers: Invented locking; featured on Soul Train. Boogaloo Sam & The Electric Boogaloos: Innovated popping & boogaloo. Spread nationally via TV & films (Breakin' 1984).

Battling as DNA: Showdowns between crews in parks, clubs, and stages. Drove creativity and became the aesthetic backbone of hip hop culture.`
            },
            {
              title: '💃 Early Dance Styles',
              content: `🔹 Breaking (B-boying/B-girling)
Core Elements: Toprock, Downrock (floorwork), Power Moves, Freezes. Vocabulary expanded with headspins, windmills, flares. Battled in cyphers: dance circles charged with energy & pride. Influenced by Uprock (mock combat dance resolving conflicts without violence).

🔹 Funk Styles (Locking & Popping)
Locking: Comic, exaggerated movements; interactive with audience. Popping: Sharp hits, waves, tutting, roboting – illusion-based artistry. Together = the West Coast funk foundation.

🔹 Party/Social Dances
1980s–90s → accessible, fun moves: Running Man, Roger Rabbit, Cabbage Patch, Kid 'n Play Kick-Step. Spread via MTV, music videos, and school parties. Later evolved into Dougie, Harlem Shake, viral TikTok trends.`
            },
            {
              title: '✊ Cultural Significance',
              content: `Rebellion + Celebration: Defying poverty and violence while celebrating life.

Identity & Belonging: Dance gave marginalized youth pride, respect, and recognition.

Global Language: Adopted in Brazil, South Africa, Europe, Asia – resonated with oppressed communities worldwide.

Beyond the Floor: Used in education, therapy, social programs ("hip hop therapy"). Empowered women & international crews to break stereotypes. Today, hip hop is recognized as art, heritage, and cultural history.`
            },
            {
              title: '📆 Timeline: Evolution of Hip Hop Dance',
              content: `1970s – Birth: Bronx block parties. Herc, Flash, Bambaataa. Breaking emerges; early crews (Rock Steady, Mighty Zulu Kings).

1980s – Breakout: Media explosion: Wild Style (1982), Flashdance (1983), Beat Street (1984). Soul Train brings locking/popping to mainstream. Michael Jackson integrates popping/boogaloo (moonwalk, 1983). Breakdance craze goes global.

1990s – Commercialization & New Styles: Hip hop in every MTV video. New Jack Swing era party dances. Battle of the Year (1990) → international stage. Division between underground cypher culture & commercial choreography.

2000s – Globalization & Internet Era: YouTube fuels international exchange. New local styles: Krumping, Jookin', Footwork, Jerkin'. Global competitions: Red Bull BC One, Planet B-Boy doc (2007). Hip hop enters TV (America's Best Dance Crew, SYTYCD).

2010s–Present – Mainstream & Olympics: Hip hop = dominant pop culture dance style. Breaking debuts in Youth Olympics (2018) → Paris Olympics (2024). TikTok dance challenges create new digital block parties. International crews raise athletic & creative standards.`
            },
            {
              title: '🌟 Conclusion',
              content: `Hip hop dance = not just steps, but culture. Born in the Bronx from struggle and survival. Grew through pioneers and battles. Expanded via funk, party moves, media, and global adoption. Today, it thrives from TikTok trends to Olympic recognition.

"Hip hop is freedom, resilience, and joy. Peace, love, unity, and having fun – that's hip hop, then and now."`
            }
          ]
        }
      }
    },
    {
      id: 'pioneers',
      title: 'Pioneers',
      icon: 'person',
      content: {
        type: 'pioneers',
        data: {
          title: 'Hip-Hop Dance OGs',
          description: 'The legendary figures who shaped hip-hop culture from the Bronx to the world',
          categories: [
            {
              title: '🕺 Foundational Pioneers (1970s–1980s)',
              subtitle: 'The Bronx → California → World',
              pioneers: [
                {
                  name: 'DJ Kool Herc',
                  role: 'Father of hip-hop',
                  description: 'Breakbeat DJing at Bronx block parties',
                  era: '1970s',
                  impact: 'Foundational'
                },
                {
                  name: 'Afrika Bambaataa',
                  role: 'Zulu Nation founder',
                  description: 'Defined hip-hop\'s pillars',
                  era: '1970s',
                  impact: 'Cultural'
                },
                {
                  name: 'Grandmaster Flash',
                  role: 'Turntablism pioneer',
                  description: 'Innovator of scratching, mixing',
                  era: '1970s',
                  impact: 'Technical'
                },
                {
                  name: 'Grand Wizard Theodore',
                  role: 'Scratching inventor',
                  description: 'Credited with inventing scratching',
                  era: '1970s',
                  impact: 'Technical'
                },
                {
                  name: 'Rock Steady Crew',
                  role: 'Breaking ambassadors',
                  description: 'Jimmy D, Jojo, Crazy Legs, Ken Swift, Frosty Freeze - Globalized breaking through media and battles',
                  era: '1970s-1980s',
                  impact: 'Global'
                },
                {
                  name: 'Dynamic Rockers',
                  role: 'Rival crew',
                  description: 'Famous Lincoln Center battle (1981)',
                  era: '1980s',
                  impact: 'Competition'
                },
                {
                  name: 'Don "Campbellock" Campbell',
                  role: 'Locking creator',
                  description: 'Creator of Locking dance style',
                  era: '1970s',
                  impact: 'Style'
                },
                {
                  name: 'Sam "Boogaloo Sam" Solomon',
                  role: 'Popping innovator',
                  description: 'Popping & boogaloo with The Electric Boogaloos',
                  era: '1970s',
                  impact: 'Style'
                },
                {
                  name: 'James Brown',
                  role: 'Precursor',
                  description: '"Get on the Good Foot" inspired early B-boys',
                  era: '1960s-1970s',
                  impact: 'Inspiration'
                }
              ]
            },
            {
              title: '🌉 Bridge Innovators (1990s–2000s)',
              subtitle: 'When hip-hop left the streets for stages, videos, and theaters',
              pioneers: [
                {
                  name: 'Rennie Harris',
                  role: 'Dance theater pioneer',
                  description: 'Pioneer of hip-hop dance theater (Puremovement)',
                  era: '1990s',
                  impact: 'Theater'
                },
                {
                  name: 'Fatima Robinson',
                  role: 'A-list choreographer',
                  description: 'Michael Jackson, Aaliyah, Black Eyed Peas',
                  era: '1990s-2000s',
                  impact: 'Commercial'
                },
                {
                  name: 'Storm (Battle Squad)',
                  role: 'European ambassador',
                  description: 'German B-boy who spread breaking and locking across Europe',
                  era: '1990s',
                  impact: 'Global'
                },
                {
                  name: 'Mr. Wiggles',
                  role: 'Educator & historian',
                  description: 'Electric Boogaloo member; educator, writer, hip-hop historian',
                  era: '1990s-2000s',
                  impact: 'Education'
                },
                {
                  name: 'Jabbawockeez',
                  role: 'Iconic masked crew',
                  description: 'America\'s Best Dance Crew winners',
                  era: '2000s',
                  impact: 'Media'
                },
                {
                  name: 'Beat Freaks',
                  role: 'All-female breaking crew',
                  description: 'Rose via America\'s Best Dance Crew',
                  era: '2000s',
                  impact: 'Representation'
                }
              ]
            },
            {
              title: '👑 Female Trailblazers',
              subtitle: 'Breaking barriers across decades',
              pioneers: [
                {
                  name: 'Cindy Campbell',
                  role: 'First party organizer',
                  description: 'Organized the first hip-hop party (1973)',
                  era: '1970s',
                  impact: 'Foundational'
                },
                {
                  name: 'MC Sha-Rock',
                  role: 'First female MC',
                  description: 'Funky 4 + 1',
                  era: '1970s',
                  impact: 'Representation'
                },
                {
                  name: 'Ana "Rokafella" Garcia',
                  role: 'Pioneer B-girl',
                  description: 'Mentor, educator',
                  era: '1990s-2000s',
                  impact: 'Education'
                },
                {
                  name: 'Toni Basil',
                  role: 'Choreographer/Locker',
                  description: 'Bridged funk styles to commercial dance',
                  era: '1970s-1980s',
                  impact: 'Commercial'
                },
                {
                  name: 'Martha Cooper',
                  role: 'Photographer',
                  description: 'Subway Art documented graffiti & breaking globally',
                  era: '1980s',
                  impact: 'Documentation'
                }
              ]
            },
            {
              title: '⭐ Modern Icons & Global Innovators (2000s–Present)',
              subtitle: 'From viral dances to Olympic recognition',
              pioneers: [
                {
                  name: 'Parris Goebel',
                  role: 'Mega choreographer',
                  description: 'Rihanna, J.Lo, Justin Bieber\'s Sorry',
                  era: '2010s',
                  impact: 'Commercial'
                },
                {
                  name: 'Les Twins',
                  role: 'Global stars',
                  description: 'Larry & Laurent Bourgeois - Beyoncé, fashion, dance battles',
                  era: '2010s',
                  impact: 'Global'
                },
                {
                  name: 'Lil\' C',
                  role: 'Krumping pioneer',
                  description: 'Featured in Rize documentary',
                  era: '2000s',
                  impact: 'Style'
                },
                {
                  name: 'Tight Eyez',
                  role: 'Krumping founder',
                  description: 'Ceasare Willis - Founder of Krumping style',
                  era: '2000s',
                  impact: 'Style'
                },
                {
                  name: 'Kida "The Great" Burns',
                  role: 'SYTYCD star',
                  description: 'From SYTYCD to world tours',
                  era: '2010s',
                  impact: 'Media'
                },
                {
                  name: 'Jalaiah Harmon',
                  role: 'TikTok creator',
                  description: 'Teen creator of viral "Renegade" dance',
                  era: '2020s',
                  impact: 'Digital'
                },
                {
                  name: 'Phil Wizard',
                  role: 'Olympic champion',
                  description: 'Canada - Olympic gold medalist in Breaking (Paris 2024)',
                  era: '2020s',
                  impact: 'Olympic'
                },
                {
                  name: 'Logan "Logistx" Edra',
                  role: 'Young prodigy',
                  description: 'First Red Bull BC One female champ, Olympic breaker',
                  era: '2020s',
                  impact: 'Olympic'
                }
              ]
            },
            {
              title: '🌍 Regional & Cultural Builders',
              subtitle: 'Spreading hip-hop culture worldwide',
              pioneers: [
                {
                  name: 'IAM & NTM',
                  role: 'French pioneers',
                  description: 'Pioneered French hip-hop music/dance crossover',
                  era: '1990s',
                  impact: 'Regional'
                },
                {
                  name: 'Battle of the Year Crews',
                  role: 'European champions',
                  description: 'Battle Squad (Germany), Wanted Posse (France), Vagabonds (France)',
                  era: '1990s-2000s',
                  impact: 'Competition'
                },
                {
                  name: 'Red Bull BC One Champions',
                  role: 'Global champions',
                  description: 'Wing (Korea), Hong10 (Korea), Menno (Netherlands), Roxrite (USA/Mexico)',
                  era: '2000s-2010s',
                  impact: 'Global'
                },
                {
                  name: 'Krump Pioneers',
                  role: 'LA innovators',
                  description: 'Tight Eyez, Miss Prissy, Lil C, Big Mijo',
                  era: '2000s',
                  impact: 'Regional'
                },
                {
                  name: 'Turfing Pioneers',
                  role: 'Oakland creators',
                  description: 'No Noize, Chonkie, BJ - Creators of Turfing',
                  era: '2000s',
                  impact: 'Regional'
                },
                {
                  name: 'Litefeet Pioneers',
                  role: 'NYC innovators',
                  description: 'Team Litefeet, Harlem Shake originators',
                  era: '2000s',
                  impact: 'Regional'
                }
              ]
            }
          ]
        }
      }
    },
    {
      id: 'grooves',
      title: 'Grooves',
      icon: 'music-note',
      content: {
        type: 'video',
        data: {
          title: 'Coming Soon',
          description: 'Master the fundamental grooves and rhythms of Hip Hop.'
        }
      }
    },
    {
      id: 'basic-steps',
      title: 'Basic Steps',
      icon: 'directions-walk',
      content: {
        type: 'steps',
        data: {
          title: 'Coming Soon',
          description: 'Learn the essential basic steps every Hip Hop dancer should know.'
        }
      }
    },
    {
      id: 'lvl1-steps',
      title: 'Lvl 1 Steps',
      icon: 'trending-up',
      content: {
        type: 'steps',
        data: {
          title: 'Coming Soon',
          description: 'Intermediate level steps to build your Hip Hop foundation.'
        }
      }
    },
    {
      id: 'lvl2-steps',
      title: 'Lvl 2 Steps',
      icon: 'star',
      content: {
        type: 'steps',
        data: {
          title: 'Coming Soon',
          description: 'Advanced level steps to challenge your Hip Hop skills.'
        }
      }
    },
    {
      id: 'pro-steps',
      title: 'Pro Steps',
      icon: 'emoji-events',
      content: {
        type: 'steps',
        data: {
          title: 'Coming Soon',
          description: 'Professional level moves for experienced Hip Hop dancers.'
        }
      }
    },
    {
      id: 'variations',
      title: 'Variations',
      icon: 'shuffle',
      content: {
        type: 'gallery',
        data: {
          title: 'Coming Soon',
          description: 'Creative variations and combinations of Hip Hop moves.'
        }
      }
    }
  ]
} 