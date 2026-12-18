/* Valores padrão. O painel ADM sobrescreve tudo isso; aqui é só o ponto de partida.
   Preços de referência: mercado Sul/Sudeste 2026, posicionamento premium. */
window.DEFAULT_CONFIG = {
  version: 1,
  business: {
    name: "Shekina",
    tagline: "Estética Automotiva",
    whatsapp: "5500000000000",      // TROCAR no painel: só números, 55 + DDD + número
    address: "Endereço da loja — configure no painel",
    instagram: "shekinaesteticaautomotiva",
    mapsUrl: "",
    logo: "",                       // envie a logo pelo painel (Marca e contato)
    pin: "1234"                     // senha do painel no modo local
  },

  vehicles: [
    { id: "moto",       name: "Moto",                 hint: "Street, sport, custom, scooter" },
    { id: "carro",      name: "Hatch / Sedã",         hint: "Onix, HB20, Corolla, Civic, Polo" },
    { id: "suv",        name: "SUV",                  hint: "Compass, T-Cross, Creta, Tiguan, X1" },
    { id: "utilitario", name: "Picape / Utilitário",  hint: "Hilux, S10, Ranger, Toro, vans" }
  ],

  /* price: null = serviço indisponível para aquele veículo */
  services: [
    { id: "lav-trad", cat: "Lavagem", name: "Lavagem Premium", duration: 60, active: true,
      desc: "Pré-lavagem com snow foam, lavagem técnica em dois baldes, rodas, caixas de roda e secagem com toalha de microfibra.",
      price: { moto: 50, carro: 70, suv: 90, utilitario: 110 } },
    { id: "lav-det", cat: "Lavagem", name: "Lavagem Detalhada", duration: 150, active: true,
      desc: "Lavagem técnica completa + descontaminação, limpeza de frisos e emblemas com pincel, aspiração, painel e cera de carnaúba.",
      price: { moto: 90, carro: 160, suv: 200, utilitario: 230 } },
    { id: "motor", cat: "Lavagem", name: "Limpeza de Motor", duration: 60, active: true,
      desc: "Desengraxe seguro com proteção dos componentes elétricos e finalização com renovador de plásticos.",
      price: { moto: 60, carro: 120, suv: 150, utilitario: 170 } },
    { id: "higi", cat: "Interior", name: "Higienização Interna", duration: 240, active: true,
      desc: "Extração de bancos e carpetes, teto, portas, cintos e dutos. Remove sujeira profunda, manchas e odores.",
      price: { moto: null, carro: 350, suv: 450, utilitario: 520 } },
    { id: "couro", cat: "Interior", name: "Hidratação de Couro", duration: 120, active: true,
      desc: "Limpeza pH neutro e hidratação que devolve maciez e protege contra rachaduras e desbotamento.",
      price: { moto: 80, carro: 220, suv: 280, utilitario: 300 } },
    { id: "oxi", cat: "Interior", name: "Oxi-sanitização", duration: 60, active: true,
      desc: "Ozônio para eliminar fungos, bactérias e cheiro de cigarro ou mofo, sem deixar resíduo.",
      price: { moto: null, carro: 120, suv: 150, utilitario: 170 } },
    { id: "pol-tec", cat: "Pintura", name: "Polimento Técnico", duration: 360, active: true,
      desc: "Correção em uma etapa: remove marcas de lavagem e riscos leves e devolve brilho profundo à pintura.",
      price: { moto: 350, carro: 650, suv: 850, utilitario: 950 } },
    { id: "pol-esp", cat: "Pintura", name: "Polimento Espelhado", duration: 600, active: true,
      desc: "Correção em múltiplas etapas para reflexo de espelho. Pede o carro por um dia inteiro.",
      price: { moto: 550, carro: 1100, suv: 1400, utilitario: 1600 } },
    { id: "farol", cat: "Pintura", name: "Revitalização de Faróis", duration: 60, active: true,
      desc: "Lixamento, polimento e selagem UV. Faróis transparentes e a luz volta a iluminar.",
      price: { moto: 80, carro: 180, suv: 180, utilitario: 200 } },
    { id: "vitri", cat: "Proteção", name: "Vitrificação de Pintura", duration: 900, active: true,
      desc: "Polimento + coating cerâmico com até 3 anos de proteção, brilho intenso e efeito repelente de água.",
      price: { moto: 600, carro: 1500, suv: 1900, utilitario: 2200 } },
    { id: "vitri-int", cat: "Proteção", name: "Impermeabilização de Bancos", duration: 120, active: true,
      desc: "Proteção para tecido ou couro contra líquidos e manchas. Ideal depois da higienização.",
      price: { moto: null, carro: 250, suv: 300, utilitario: 340 } }
  ],

  plans: [
    { id: "essencial", name: "Essencial", featured: false,
      items: ["2 Lavagens Detalhadas por mês", "Cera de carnaúba em toda visita", "Agendamento prioritário"],
      price: { moto: 149, carro: 279, suv: 349, utilitario: 389 } },
    { id: "signature", name: "Signature", featured: true,
      items: ["4 Lavagens Detalhadas por mês", "1 Oxi-sanitização por mês", "Limpeza de motor trimestral", "10% off em polimento e vitrificação"],
      price: { moto: 259, carro: 499, suv: 599, utilitario: 669 } },
    { id: "black", name: "Black", featured: false,
      items: ["Lavagens Detalhadas ilimitadas (1 por semana)", "Higienização interna trimestral", "Manutenção de vitrificação inclusa", "Leva e traz em até 10 km", "20% off em todos os serviços"],
      price: { moto: 390, carro: 890, suv: 1050, utilitario: 1150 } }
  ],

  /* 0 = domingo ... 6 = sábado */
  hours: [
    { day: 0, open: "08:00", close: "12:00", closed: true },
    { day: 1, open: "08:00", close: "18:00", closed: false },
    { day: 2, open: "08:00", close: "18:00", closed: false },
    { day: 3, open: "08:00", close: "18:00", closed: false },
    { day: 4, open: "08:00", close: "18:00", closed: false },
    { day: 5, open: "08:00", close: "18:00", closed: false },
    { day: 6, open: "08:00", close: "14:00", closed: false }
  ],
  booking: {
    slotMinutes: 30,     // de quanto em quanto tempo abre horário
    bufferMinutes: 30,   // carência depois de cada serviço antes do próximo horário
    boxes: 1,            // quantos veículos atendidos ao mesmo tempo
    daysAhead: 21,       // até quantos dias à frente aceita agendamento
    blockedDates: []     // ["2026-12-25", ...]
  }
};
