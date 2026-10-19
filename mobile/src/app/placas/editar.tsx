import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Boton, Campo, Pantalla, Tarjeta, Texto, Vacio } from '@/components/ui';
import { actualizarPlaca, obtenerPlaca } from '@/db/placas';
import { useCargar } from '@/hooks/useCargar';

type Formulario = { codigo: string; nombre: string; descripcion: string };

export default function EditarPlaca() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const placaId = Number(id);
  const { db, datos } = useCargar(async (db) => ({ placa: await obtenerPlaca(db, placaId) }), [placaId]);
  const [form, setForm] = useState<Formulario | null>(null);

  // Se rellena una sola vez: si la pantalla vuelve a ganar el foco no se pierde lo escrito.
  useEffect(() => {
    if (datos?.placa && form === null) {
      const p = datos.placa;
      setForm({ codigo: p.codigo, nombre: p.nombre, descripcion: p.descripcion ?? '' });
    }
  }, [datos, form]);

  if (!datos) return null;
  if (!datos.placa) return <Vacio texto="Placa no encontrada." />;
  if (!form) return null;

  const cambiar = (campo: keyof Formulario) => (v: string) => setForm({ ...form, [campo]: v });

  async function guardar() {
    if (!form) return;
    if (form.codigo.trim() === '' || form.nombre.trim() === '') {
      Alert.alert('Faltan datos', 'El código y el nombre son obligatorios.');
      return;
    }
    try {
      await actualizarPlaca(db, placaId, {
        codigo: form.codigo.trim(),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || null,
      });
      router.back();
    } catch (err) {
      const msg = String(err).includes('UNIQUE') ? 'Ya existe otra placa con ese código.' : String(err);
      Alert.alert('No se pudo guardar', msg);
    }
  }

  return (
    <Pantalla>
      <Tarjeta>
        <Campo etiqueta="Código *" valor={form.codigo} onCambio={cambiar('codigo')} />
        <Campo etiqueta="Nombre *" valor={form.nombre} onCambio={cambiar('nombre')} />
        <Campo etiqueta="Descripción" valor={form.descripcion} onCambio={cambiar('descripcion')} multilinea />
        <Texto secundario>
          Las placas por panel, el encajado, las fotos y los pasos se cambian en la ficha de la placa.
        </Texto>
      </Tarjeta>
      <Boton titulo="Guardar cambios" onPress={guardar} />
    </Pantalla>
  );
}
