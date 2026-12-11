import NepaliCouple from './NepaliCouple';

/** Loading screen content: our couple walking, with a message under it. */
export default function CoupleLoader({ message }: { message: string }) {
  return (
    <div className="mx-auto w-full max-w-[15rem] text-center">
      <NepaliCouple scene="walk" className="mx-auto w-full" />
      <p className="font-heading mt-1 text-xl">{message}</p>
    </div>
  );
}
