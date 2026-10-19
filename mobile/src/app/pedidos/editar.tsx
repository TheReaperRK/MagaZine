import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Boton, Campo, Pantalla, Tarjeta, Texto, Vacio } from '@/components/ui';
import { actualizarPedido, obtenerPedido } from '@/db/pedidos';
import { cantidadMinimaPedido, validarFormularioPedido, type FormularioPedido } from '@/domain/calculos';
import { useCargar } from '@/hooks/useCargar';

export default function EditarPedido() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pedidoId = Number(id);
  const { db, datos: carga } = useCargar(async (db) => ({ detalle: await obtenerPedido(db, pedidoId) }), [pedidoId]);
  const datos = carga?.detalle;
  const [form, setForm] = useState<FormularioPedido | null>(null);

  // Se rellena una sola vez: si la pantalla vuelve a ganar el foco no se pierde lo escrito.
  useEffect(() => {
    if (datos && form === null) {
      const p = datos.pedido;
      setForm({
        referencia: p.referencia,
        cliente: p.cliente ?? '',
        cantidad: String(p.cantidad),
        fecha: p.fechaObjetivo ?? '',
        notas: p.notas ?? '',
      });
    }
  }, [datos, form]);

  if (!carga) return null;
  if (!datos) return <Vacio texto="Pedido no encontrado." />;
  if (!form) return null;

  const minimo = cantidadMinimaPedido(datos.pasos, datos.resumen.unidadesEntregadas);
  const cambiar = (campo: keyof FormularioPedido) => (v: string) => setForm({ ...form, [campo]: v });

  async function guardar() {
    if (!form) return;
    const v = validarFormularioPedido(form, minimo);
    if (!v.ok) {
      Alert.alert('No válido', v.error);
      return;
    }
    await actualizarPedido(db, pedidoId, v.datos);
    router.back();
  }

  return (
    <Pantalla>
      <Tarjeta>
        <Texto secundario>
          Placa: {datos.placa.codigo} · {datos.placa.nombre} (no se puede cambiar: los pasos se copiaron al crear el
          pedido)
        </Texto>
        <Campo etiqueta="Referencia del pedido *" valor={form.referencia} onCambio={cambiar('referencia')} />
        <Campo etiqueta="Cantidad de placas *" valor={form.cantidad} onCambio={cambiar('cantidad')} teclado="number-pad" />
        {minimo > 1 && (
          <Texto secundario>Mínimo {minimo}: ya hay placas hechas en algún paso o entregadas.</Texto>
        )}
        <Campo etiqueta="Cliente" valor={form.cliente} onCambio={cambiar('cliente')} />
        <Campo
          etiqueta="Fecha objetivo (AAAA-MM-DD)"
          valor={form.fecha}
          onCambio={cambiar('fecha')}
          placeholder="2026-11-30"
        />
        <Campo etiqueta="Notas" valor={form.notas} onCambio={cambiar('notas')} multilinea />
      </Tarjeta>
      <Boton titulo="Guardar cambios" onPress={guardar} />
    </Pantalla>
  );
}
