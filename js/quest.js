// Quête du prologue : « Le message scellé ».
// {nom} est remplacé par le nom du Coursier.
// who : narrateur, gaude (Mère Gaude), cliquet (le dragonnet), inconnu, systeme.

const N = text => ({ who: 'narrateur', text });
const G = text => ({ who: 'gaude', text });
const C = text => ({ who: 'cliquet', text });
const I = text => ({ who: 'inconnu', text });

export const ITEMS = {
  'fiole de braise': { rarete: 'commun', effet: 'Rend un cœur quand tu tombes à zéro.' },
  'cape de suie': { rarete: 'commun', effet: 'Les épreuves de Fondu sont plus faciles.' },
  'dague de verre-noir': { rarete: 'rare', effet: 'Une lame qui ne reflète pas la lumière.' },
  'bottes de coursier': { rarete: 'rare', effet: 'Les épreuves de Fuite durent 5 secondes de moins.' },
  'carte des égouts': { rarete: 'commun', effet: 'Révèle des passages sous Lanterneuve.' },
  'médaillon gris': { rarete: 'ancien', effet: 'Le symbole du Concile Gris. Il est tiède au toucher.' },
  'lanterne d\'écho': { rarete: 'ancien', effet: 'Une lumière qui murmure. Vesper voudra la voir.' },
};

export const QUEST = {
  id: 'prologue',
  title: 'Le message scellé',

  intro: [
    N('Lanterneuve. La taverne du Fanal Boiteux. Dehors, la Nuit-Ferrée, comme toujours. Dedans, l\'odeur du feu et de la bière tiède.'),
    G('Alors c\'est toi, {nom}. La nouvelle Ombre de l\'Ordre. Approche.'),
    G('J\'ai un pli pour le Relais des Saules, hors des murs. Le gardien n\'a plus donné de nouvelles depuis trois nuits. Tu portes ce message, tu rapportes sa réponse. Et surtout : tu ne brises pas le sceau.'),
    C('Clic-clic ! On y va ? On y va ! Enfin… si ce n\'est pas trop dangereux. C\'est dangereux ?'),
    G('Ton dragonnet parle trop. Garde-le quand même, il a du flair. Allez. La nuit n\'arrête pas le pas.'),
  ],

  departure: [
    N('Tu glisses le pli scellé contre ta poitrine et tu passes la porte de la cité. Les faubourgs s\'ouvrent devant toi, noyés d\'ombre. Cours, {nom}. Ta route commence ici.'),
  ],

  // Arrivée à mi-parcours : le relais abandonné.
  midpoint: [
    N('Le Relais des Saules. Ou ce qu\'il en reste. La porte est arrachée. Le feu est froid depuis longtemps.'),
    C('Il n\'y a personne… Attends. Là, sur le mur. Quelqu\'un a gravé un cercle. Un cercle brisé.'),
    N('Le symbole du Concile Gris. Sous la table renversée, tu trouves le carnet du gardien. La dernière page tremble d\'une écriture pressée.'),
    I('Ils cherchent le Coursier. Celui qui porte le pli. Quoi qu\'il arrive, ne le laissez pas ouvrir le message.'),
    N('Un silence. Puis, au loin, des pas métalliques. Il faut rentrer à Lanterneuve. Maintenant.'),
  ],

  returnStart: [
    C('{nom}, je sens l\'odeur du feu de la taverne. Lanterneuve est {retour}. À peu près {distanceRetour}.'),
  ],

  ending: {
    success: [
      N('Les murs de Lanterneuve surgissent de l\'ombre. Tu franchis la porte, le souffle court, le pli toujours scellé contre ton cœur.'),
      G('Te voilà. Vivant, c\'est déjà ça. Montre-moi ce que tu as trouvé.'),
      N('Tu poses le carnet du gardien sur le comptoir. Mère Gaude lit la dernière page. Son visage se ferme.'),
      G('Le Concile cherche le porteur. Pas le message : le porteur. Garde ce pli, {nom}. Et ne l\'ouvre pas. Pas encore. Repose-toi. Demain, nous saurons qui t\'en veut.'),
      C('Moi, je dis qu\'on l\'ouvre. Juste un peu. Non ? Bon.'),
    ],
    wounded: [
      N('Tu t\'effondres contre la porte de Lanterneuve. Des mains te relèvent. On te porte jusqu\'au Fanal Boiteux.'),
      G('Tu tiens à peine debout. Les pillards ont gardé ta bourse, mais tu as gardé la vie. Et le pli. C\'est l\'essentiel.'),
      C('Je t\'ai traîné sur au moins… trois pas. Tu me dois une huile de première qualité.'),
      G('Repose-toi. Le Concile cherche le porteur, {nom}. Pas le message : le porteur. On en reparlera.'),
    ],
    bivouac: [
      N('Tes jambes refusent d\'aller plus loin. Tu trouves un abri sous une arche effondrée et tu allumes un feu minuscule.'),
      C('On dort ici ? D\'accord. Je monte la garde. Enfin, je ferme un œil sur deux.'),
      N('Ta progression est sauvegardée. La route vers Lanterneuve t\'attendra.'),
    ],
  },

  // Texte quand le jeu ne peut pas repérer le carrefour sur la carte.
  fallbackChoiceIntro: 'Au prochain croisement de ton choix.',

  choices: {
    outbound: [
      {
        id: 'marche',
        setup: [N('Devant toi, deux chemins se séparent. D\'un côté, les lanternes rouges du marché aux ombres. De l\'autre, le vieux cimetière des Coursiers, silencieux.')],
        options: [
          { label: 'le marché aux ombres', outcome: [N('Tu te faufiles entre les étals. Une main leste, la tienne, ramasse une fiole oubliée sur un comptoir.'), C('Je n\'ai rien vu. Vraiment rien.')], effects: { item: 'fiole de braise', xp: 20 } },
          { label: 'le cimetière des Coursiers', outcome: [N('Entre les tombes, tu lis des noms d\'anciens Coursiers. Sur l\'une d\'elles, quelqu\'un a laissé des pièces, en offrande. Tu en prends deux. Les morts n\'en ont plus besoin.')], effects: { gold: 8, xp: 20 } },
        ],
      },
      {
        id: 'mendiant',
        setup: [N('Un vieillard aveugle est assis contre un mur. Il tend la main, et murmure : la route n\'est pas sûre ce soir.')],
        options: [
          { label: 'écouter le vieil homme', outcome: [I('Des hommes en gris sont passés. Ils demandaient si un Coursier était sorti de la ville. Méfie-toi des cercles brisés.'), N('Tu lui laisses une pièce. Il sourit sans te voir.')], effects: { gold: -1, flag: 'averti', xp: 25 } },
          { label: 'l\'ignorer', outcome: [N('Tu passes sans t\'arrêter. Derrière toi, le vieil homme rit doucement.'), C('Il me fait peur, celui-là.')], effects: { xp: 10 } },
        ],
      },
      {
        id: 'forge',
        setup: [N('Une lueur orange : une forge naine abandonnée, et un passage étroit entre deux murs noirs de suie.')],
        options: [
          { label: 'fouiller la forge', outcome: [N('Sous une enclume renversée, une cape couverte de suie. Parfaite pour une Ombre.')], effects: { item: 'cape de suie', xp: 20 } },
          { label: 'le passage étroit', outcome: [N('Le passage te fait gagner du terrain. Tu arrives plus vite, et plus discrètement.'), C('Joli raccourci ! Je l\'avais vu aussi. Si si.')], effects: { xp: 30 } },
        ],
      },
      {
        id: 'puits',
        setup: [C('Psst ! Tu entends ? Quelque chose brille au fond d\'un puits, par là. Et par là, il y a une patrouille de la garde. Ils ont l\'air de mauvaise humeur.')],
        options: [
          { label: 'le puits', outcome: [N('Tu descends quelques barreaux rouillés. Une bourse, coincée entre deux pierres. Quelqu\'un l\'a cachée là, il y a longtemps.')], effects: { gold: 12, xp: 20 } },
          { label: 'la patrouille', outcome: [N('Les gardes te reconnaissent à ton insigne de Coursier. L\'un d\'eux te glisse une carte froissée : les égouts de la ville, au cas où.')], effects: { item: 'carte des égouts', xp: 20 } },
        ],
      },
      {
        id: 'chant',
        setup: [N('Un chant étrange monte d\'une ruelle : une voix douce, presque humaine, qui répète une note sans fin. De l\'autre côté, le bruit rassurant d\'une taverne de quartier.')],
        options: [
          { label: 'suivre le chant', outcome: [N('Au bout de la ruelle, une lanterne posée sur le sol. Elle chante toute seule. Quand tu la prends, le chant s\'arrête.'), C('Je n\'aime pas ça. Je n\'aime pas du tout ça.')], effects: { item: 'lanterne d\'écho', flag: 'lanterne', xp: 35 } },
          { label: 'la taverne', outcome: [N('Un verre d\'eau-de-feu, offert au Coursier de passage. La chaleur te monte aux joues. Tu repars, ragaillardi.')], effects: { hearts: 1, xp: 15 } },
        ],
      },
      {
        id: 'statue',
        setup: [N('Une immense statue de Coursier, tête tranchée, garde une place déserte. Une rumeur dit qu\'on cache des choses dans son socle. Plus loin, un raccourci à travers des jardins morts.')],
        options: [
          { label: 'la statue', outcome: [N('Le socle sonne creux. Tu fais glisser une pierre : une dague à la lame noire comme la nuit.')], effects: { item: 'dague de verre-noir', xp: 25 } },
          { label: 'les jardins morts', outcome: [N('Les arbres pétrifiés défilent autour de toi. Personne ne te suit. Pour l\'instant.')], effects: { xp: 20 } },
        ],
      },
    ],
    // Au retour, la première option est toujours celle qui ramène vers Lanterneuve.
    return: [
      {
        id: 'retour-pont',
        home: true,
        setup: [C('Deux routes ! Une sent la maison. L\'autre sent… l\'or. Et un peu le danger.')],
        options: [
          { label: 'le chemin de Lanterneuve', outcome: [N('Tu gardes le cap. Les pas métalliques derrière toi s\'éloignent.')], effects: { xp: 15 } },
          { label: 'le détour vers l\'or', outcome: [N('Un chariot renversé, des pièces dans la boue. Tu en ramasses une poignée, mais tu as perdu du temps.'), C('Ils se rapprochent ! Je dis ça, je dis rien.')], effects: { gold: 15, flag: 'poursuivi', xp: 15 } },
        ],
      },
      {
        id: 'retour-blesse',
        home: true,
        setup: [N('Un Coursier blessé est adossé à une borne. Il t\'appelle à l\'aide. La direction de la ville est de l\'autre côté.')],
        options: [
          { label: 'Lanterneuve', outcome: [N('Tu détournes les yeux et tu continues. Le message passe avant tout. C\'est la règle de l\'Ordre. Elle est dure.')], effects: { xp: 10 } },
          { label: 'aider le Coursier blessé', outcome: [I('Merci… Prends ça. Je l\'ai arraché à l\'un d\'eux.'), N('Il te tend un médaillon gris, gravé d\'un cercle brisé.')], effects: { item: 'médaillon gris', flag: 'medaillon', xp: 35 } },
        ],
      },
      {
        id: 'retour-toits',
        home: true,
        setup: [C('Par ici, on rentre direct ! Par là, des toits bas, une vraie route d\'Ombre. Plus long, mais plus discret.')],
        options: [
          { label: 'la route directe', outcome: [N('Tu fonces vers la cité. Tes jambes connaissent le chemin, maintenant.')], effects: { xp: 15 } },
          { label: 'les toits', outcome: [N('De toit en toit, tu aperçois dans une cour trois silhouettes grises penchées sur une carte. Une carte de Lanterneuve.')], effects: { flag: 'espion', xp: 30 } },
        ],
      },
      {
        id: 'retour-marchand',
        home: true,
        setup: [I('Psst, Coursier ! Bottes de qualité, à moitié prix. Elles ont appartenu à un champion. Il n\'en a plus besoin.'), N('Le marchand est sur ta route de traverse. La cité est dans l\'autre direction.')],
        options: [
          { label: 'Lanterneuve', outcome: [N('Tu ignores le marchand. Il hausse les épaules.')], effects: { xp: 10 } },
          { label: 'le marchand', outcome: [N('Tu marchandes en courant. Il cède. Les bottes sont légères comme un souffle.'), C('Elles te vont bien ! Elles sentent un peu le mort, mais elles te vont bien.')], effects: { gold: -10, item: 'bottes de coursier', xp: 20 } },
        ],
      },
    ],
  },

  trials: {
    outbound: [
      {
        id: 'loups', kind: 'fuite', duration: 25,
        intro: [N('Un hurlement. Puis deux. Des loups-de-cendre ont flairé ta piste. Ils sortent de l\'ombre, les yeux comme des braises.'), C('Cours ! Cours ! Pourquoi tu ne cours pas encore ?')],
        success: [N('Tu les distances. Leurs hurlements se perdent derrière toi. Sur le chemin, tu ramasses un croc arraché : il vaut quelques pièces.')],
        fail: [N('Un croc t\'effleure le mollet avant que tu ne leur échappes. Ça brûle.')],
        reward: { gold: 6, xp: 40 }, penalty: { hearts: -1, xp: 15 },
      },
      {
        id: 'garde', kind: 'fondu', duration: 30,
        intro: [N('Une patrouille du Concile Gris, droit devant. Six silhouettes, des lanternes voilées. Fonds-toi dans l\'ombre, {nom}. Ralentis. Marche. Laisse-les passer.')],
        success: [N('Ils passent à trois pas de toi sans te voir. L\'un d\'eux laisse tomber une bourse. L\'Ombre la ramasse.')],
        fail: [N('Un cri. On t\'a vu ! Tu files avant qu\'ils ne t\'encerclent, mais une pierre te frappe l\'épaule.')],
        reward: { gold: 10, xp: 40 }, penalty: { hearts: -1, xp: 15 },
      },
      {
        id: 'pont', kind: 'velours', duration: 90,
        intro: [N('Un vieux pont de cordes au-dessus d\'un ravin. Il grince à chaque pas. Il faut un rythme régulier, sans à-coups. Ni trop vite, ni trop lent. Tiens ton allure.')],
        success: [N('Tu touches l\'autre rive. Derrière toi, une corde cède dans un claquement. Juste à temps.')],
        fail: [N('Une planche se brise sous ton pied. Tu te rattrapes de justesse, en t\'écorchant les mains.')],
        reward: { xp: 50 }, penalty: { hearts: -1, xp: 20 },
      },
      {
        id: 'wyrm', kind: 'fondu', duration: 40,
        intro: [N('Le sol tremble. Au-dessus des toits passe une ombre immense : un wyrm de fer, un dragon de guerre redevenu sauvage. Ses yeux balaient la rue. Immobile, ou presque. Marche lentement.'), C('Je… ne… respire… plus.')],
        success: [N('Le wyrm s\'éloigne dans un grondement de rouages. Dans la poussière qu\'il a soulevée, une écaille de métal brille. Elle vaut une petite fortune.')],
        fail: [N('Le wyrm crache un jet de vapeur brûlante dans ta direction. Tu plonges à l\'abri, mais pas assez vite.')],
        reward: { gold: 20, xp: 60 }, penalty: { hearts: -1, xp: 20 },
      },
    ],
    return: [
      {
        id: 'poursuite', kind: 'fuite', duration: 30,
        intro: [N('Ils sont là. Les hommes du Concile, sortis du relais. Ils t\'ont vu. Fuis, {nom} ! Maintenant !')],
        success: [N('Tu les sèmes dans un dédale de ruelles. Leurs cris s\'éteignent.')],
        fail: [N('Une main gantée t\'attrape la cape. Tu te dégages d\'un coup sec, mais tu y laisses des plumes.')],
        reward: { xp: 50 }, penalty: { hearts: -1, xp: 20 },
      },
      {
        id: 'chien', kind: 'fuite', duration: 20,
        intro: [N('Un chien de métal, lâché sur ta trace. Il est rapide. Tu dois l\'être plus. Sprinte !')],
        success: [N('Le chien s\'emmêle dans une grille. Il couine, coincé. Tu es déjà loin.')],
        fail: [N('Ses crocs d\'acier se referment sur ta botte. Tu le repousses, mais tu boites.')],
        reward: { xp: 40, gold: 5 }, penalty: { hearts: -1, xp: 15 },
      },
      {
        id: 'porte', kind: 'fondu', duration: 30,
        intro: [N('Des sentinelles du Concile surveillent un carrefour. Ralentis. Marche. Une Ombre ne court pas quand on la regarde.')],
        success: [N('Tu glisses entre eux comme une rumeur. Personne ne t\'a vu passer.')],
        fail: [N('Une sentinelle se retourne. Tu cours, mais une flèche te frôle le bras.')],
        reward: { xp: 45, gold: 8 }, penalty: { hearts: -1, xp: 15 },
      },
      {
        id: 'brume', kind: 'velours', duration: 75,
        intro: [N('Une brume épaisse tombe sur la route. Dedans, des choses chuchotent. Garde un pas régulier, ne te laisse pas distraire. Tiens ton allure.')],
        success: [N('Tu sors de la brume. Les chuchotements restent derrière toi. Ils disaient ton nom.')],
        fail: [N('Tu perds le rythme. Quelque chose de froid t\'effleure la nuque. Tu ressors de la brume en tremblant.')],
        reward: { xp: 45 }, penalty: { hearts: -1, xp: 15 },
      },
    ],
  },

  flavor: {
    outbound: [
      [N('Les faubourgs défilent. Des maisons aux volets clos, des lanternes mourantes. Au-dessus de toi, l\'Anneau découpe le ciel d\'un cercle noir, frangé d\'une lumière pâle.')],
      [N('Une cloche sonne quelque part, très loin. Dans la Nuit-Ferrée, les cloches comptent les heures qu\'on ne voit plus passer.')],
      [C('Tu savais que je suis né dans une boîte à outils ? Enfin, je crois. Mes premiers souvenirs, c\'est une clé à molette. Elle était très gentille.')],
      [N('Un vent froid se lève. Il porte une odeur de rouille et de pluie. Tes pas résonnent sur les pavés humides.')],
      [C('Tu veux savoir ce qu\'il y a dans le pli ? Moi oui. Je pourrais juste… soulever un coin du sceau. Non ? D\'accord. Je disais ça pour toi.')],
      [N('Des fenêtres s\'allument sur ton passage, puis s\'éteignent. Les gens d\'ici n\'aiment pas les Coursiers. Les Coursiers apportent rarement de bonnes nouvelles.')],
      [N('Un fanal de quartier vacille au-dessus d\'une place. Sa lumière bleue tremble, comme un cœur fatigué. Tous les fanaux faiblissent, ces temps-ci.')],
    ],
    return: [
      [N('Derrière toi, très loin, un cor sonne. Trois notes graves. Le Concile appelle ses chiens.')],
      [C('Je ne veux pas t\'inquiéter, mais je crois qu\'on nous suit. Ou alors c\'est mon ombre. J\'ai une ombre très inquiétante.')],
      [N('Le pli scellé pèse contre ta poitrine. Il te semble plus lourd qu\'au départ. Il te semble presque… chaud.')],
      [C('Quand on sera rentrés, je veux une huile de première qualité. Et un ruban. Je mérite un ruban.')],
      [N('Les lumières de Lanterneuve apparaissent par instants, entre les toits. Le Grand Fanal brille moins fort que d\'habitude.')],
    ],
  },

  // Trêve : quand le coureur s'arrête (feu rouge, lacet…)
  truce: [
    [N('Tu t\'arrêtes un instant à l\'abri d\'une arche. Reprends ton souffle. La route attendra.')],
    [C('Pause ? Très bien. Je surveille. Je surveille très fort.')],
    [N('Tu te plaques contre un mur. Personne. Tu peux souffler.')],
    [N('Un instant d\'immobilité. Dans le silence, tu entends ton cœur, et le vent dans les ruines.')],
  ],

  homeHints: [
    'Lanterneuve est {retour}, à environ {distanceRetour}.',
    'Le Grand Fanal brille {retour}. Encore {distanceRetour}.',
    'Clic ! Je sens la taverne {retour}. {distanceRetour}, à vue de museau.',
  ],
};
