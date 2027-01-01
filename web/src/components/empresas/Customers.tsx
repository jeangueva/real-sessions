import { useLayoutEffect, useRef, useState } from "react";

/**
 * Who answers the phone: five of the nine simulated customers that ship with
 * the call-centre templates (src/training/scenarios.ts), each with what they
 * are like and how they open. Choosing one brings them to the front.
 */

interface Customer {
  name: string;
  line: string;
  trait: string;
  says: string;
  avatar: string;
  tile: string;
}

const CUSTOMERS: Customer[] = [
  { name: "Milagros", line: "Reclamos", trait: "No reconoce un cobro", says: "Me cobraron 59 soles por algo que nunca pedí. Los quiero de vuelta hoy.", avatar: "/avatars/level-2.png", tile: "from-[#F08E6B] to-[#FBD9C8]" },
  { name: "Jorge", line: "Cobranzas", trait: "Dice que ya pagó", says: "Esa cuota la pagué en agencia hace tres semanas. El error es de ustedes.", avatar: "/avatars/level-5.png", tile: "from-[#6FA8EC] to-[#D6E6FA]" },
  { name: "Rosa", line: "Cobranzas", trait: "Quiere pagar, pero no todo", says: "Puedo dar 300 el viernes y el resto a fin de mes, pero si me cobran mora no.", avatar: "/avatars/level-3.png", tile: "from-[#F6B733] to-[#FDE9B8]" },
  { name: "Luis", line: "Cobranzas", trait: "Amenaza con Indecopi", says: "Es la tercera vez que me llaman esta semana. Los voy a denunciar.", avatar: "/avatars/level-6.png", tile: "from-[#6DBB84] to-[#D5EEDB]" },
  { name: "Raúl", line: "Ventas", trait: "Tiene una oferta más barata", says: "La otra empresa me lo deja en 75. ¿Por qué pagaría más con ustedes?", avatar: "/avatars/level-4.png", tile: "from-[#E79AC4] to-[#FADDEC]" },
];

export function Customers() {
  const [active, setActive] = useState(2);
  const chosen = CUSTOMERS[active]!;
  const track = useRef<HTMLUListElement>(null);

  // On a phone the row scrolls: whoever is speaking below must be in view.
  // The row's own scroll only, so arriving never moves the page.
  useLayoutEffect(() => {
    const row = track.current;
    const card = row?.children[active] as HTMLElement | undefined;
    if (row && card) row.scrollLeft = card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2;
  }, [active]);

  return (
    <div>
      <ul
        ref={track}
        aria-label="Clientes simulados"
        className="relative mx-auto flex w-full max-w-6xl snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 pt-6 [scrollbar-width:none] sm:px-6 lg:grid lg:grid-cols-5 lg:items-end lg:overflow-visible [&::-webkit-scrollbar]:hidden"
      >
        {CUSTOMERS.map((customer, index) => {
          const on = index === active;
          return (
            <li key={customer.name} className="w-[44%] shrink-0 snap-center sm:w-[28%] lg:w-auto">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setActive(index)}
                className={`focus-ring flex h-full w-full flex-col rounded-3xl p-2.5 text-left ring-1 backdrop-blur-md transition-[transform,background-color] duration-300 ease-press ${
                  on ? "bg-white/20 ring-white/45 lg:-translate-y-5" : "bg-white/10 ring-white/15 hover:bg-white/15 lg:hover:-translate-y-1.5"
                }`}
              >
                <span aria-hidden className={`grid aspect-[5/4] w-full place-items-end overflow-hidden rounded-2xl bg-gradient-to-b ${customer.tile}`}>
                  <img src={customer.avatar} alt="" width={200} height={200} className="mx-auto h-[92%] w-auto object-contain" />
                </span>
                <span className="block px-1 pb-1 pt-3">
                  <span className="block text-xl font-semibold tracking-[-0.02em]">{customer.name}</span>
                  <span className="mt-0.5 block text-xs text-white/75">{customer.trait}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <p aria-live="polite" className="mx-auto mt-4 min-h-[5.5rem] max-w-2xl px-4 text-center text-lg leading-snug sm:min-h-[4.5rem] sm:px-6">
        “{chosen.says}”
        <span className="mt-1 block text-sm text-white/65">
          {chosen.name}, {chosen.line.toLowerCase()}
        </span>
      </p>
    </div>
  );
}
