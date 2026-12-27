import { redirect } from 'next/navigation';

/** As fotos agora ficam dentro da Evolução; quem tem o endereço antigo salvo chega lá. */
export default function FotosPage() {
  redirect('/treino/evolucao');
}
