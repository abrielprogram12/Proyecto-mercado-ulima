import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useAviso } from '../../../context/AvisoContext';
import {
  leerArchivoImagen,
  obtenerFotosEnriquecidasAviso
} from '../../../data/imagenesDatos';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import SeccionDatosArticulo from './SeccionDatosArticulo';
import SeccionFotosYPrecio from './SeccionFotosYPrecio';
import { validarFormularioAviso } from './publicacionesUtils';
import './publicaciones.css';

const FORMULARIO_VACIO = {
  titulo: '',
  categoria: 'Libros de texto',
  curso: 'Cálculo I',
  condicion: 'Muy buen estado',
  descripcion: '',
  precio: '',
  aceptaOfertas: true,
  montoMinimo: '',
  fotos: []
};

export default function NuevoAvisoPage() {
  const { id } = useParams();
  const esModoEdicion = Boolean(id);
  const navigate = useNavigate();
  const { usuarioActual } = useAuth();
  const {
    obtenerAvisoPorId,
    cargarAvisos,
    yaCargoAvisos,
    crearAviso,
    editarAviso
  } = useAviso();

  useEffect(() => {
    if (esModoEdicion) {
      cargarAvisos();
    }
  }, [esModoEdicion, cargarAvisos]);

  const avisoOriginal = esModoEdicion ? obtenerAvisoPorId(id) : null;

  const [formData, setFormData] = useState(FORMULARIO_VACIO);
  const [errores, setErrores] = useState({});
  const [notificacion, setNotificacion] = useState(null);

  useEffect(() => {
    if (esModoEdicion && avisoOriginal) {
      const enriquecidas = obtenerFotosEnriquecidasAviso(avisoOriginal);
      setFormData({
        titulo: avisoOriginal.titulo || '',
        categoria: avisoOriginal.categoria || 'Libros de texto',
        curso: avisoOriginal.curso || 'Cálculo I',
        condicion: avisoOriginal.condicion || 'Muy buen estado',
        descripcion: avisoOriginal.descripcion || '',
        precio: String(avisoOriginal.precio ?? ''),
        aceptaOfertas: Boolean(avisoOriginal.aceptaOfertas),
        montoMinimo: String(
          avisoOriginal.montoMinimo ?? avisoOriginal.precio ?? ''
        ),
        fotos:
          Array.isArray(avisoOriginal.fotos) && avisoOriginal.fotos.length > 0
            ? enriquecidas
            : []
      });
    } else if (!esModoEdicion) {
      setFormData(FORMULARIO_VACIO);
    }
  }, [id, esModoEdicion, avisoOriginal?.id]);

  if (esModoEdicion && !avisoOriginal && !yaCargoAvisos) {
    return (
      <div className="page-container">
        <p className="text-aux">Cargando publicación...</p>
      </div>
    );
  }

  if (esModoEdicion && !avisoOriginal) {
    return (
      <div className="page-container">
        <EstadoVacio
          icono="📚"
          titulo="Aviso no encontrado"
          descripcion="No existe la publicación que intentas editar."
          textoBoton="Volver a mis publicaciones"
          rutaBoton="/mis-publicaciones"
        />
      </div>
    );
  }

  const handleChange = (campo, valor) => {
    const actualizado = { ...formData, [campo]: valor };
    setFormData(actualizado);
    if (Object.keys(errores).length > 0) {
      setErrores(validarFormularioAviso(actualizado));
    }
  };

  const handleSeleccionarArchivos = async (e) => {
    const archivos = Array.from(e.target.files || []);
    e.target.value = '';
    if (archivos.length === 0) return;

    const cupoRestante = 6 - formData.fotos.length;
    if (cupoRestante <= 0) return;

    const aProcesar = archivos.slice(0, cupoRestante);
    const nuevas = [];
    let errorDetectado = null;

    for (const file of aProcesar) {
      const res = await leerArchivoImagen(file);
      if (!res.ok) {
        errorDetectado = res.error;
      } else {
        nuevas.push({
          id: `f-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          etiqueta: res.nombre.replace(/\.[^.]+$/, ''),
          url: res.url,
          principal: false
        });
      }
    }

    if (errorDetectado) {
      setNotificacion({
        tipo: 'error',
        titulo: 'Archivo no válido.',
        mensaje: errorDetectado
      });
    }

    if (nuevas.length > 0) {
      const combinadas = [...formData.fotos, ...nuevas]
        .slice(0, 6)
        .map((f, idx) => ({
          ...f,
          principal: idx === 0
        }));
      handleChange('fotos', combinadas);
    }
  };

  const handleMarcarPortada = (idFoto) => {
    const objetivo = formData.fotos.find((f) => f.id === idFoto);
    if (!objetivo) return;
    const resto = formData.fotos.filter((f) => f.id !== idFoto);
    const reordenadas = [objetivo, ...resto].map((f, idx) => ({
      ...f,
      principal: idx === 0
    }));
    handleChange('fotos', reordenadas);
  };

  const handleEliminarFoto = (idFoto) => {
    const restantes = formData.fotos
      .filter((f) => f.id !== idFoto)
      .map((f, idx) => ({ ...f, principal: idx === 0 }));
    handleChange('fotos', restantes);
  };

  const handleGuardarBorrador = async () => {
    if (!usuarioActual) {
      setNotificacion({
        tipo: 'error',
        mensaje: 'Debes iniciar sesión para guardar un borrador.'
      });
      return;
    }

    const res = esModoEdicion
      ? await editarAviso(id, { ...formData, estado: 'Borrador' })
      : await crearAviso(
          {
            ...formData,
            vendedorId: usuarioActual.id,
            vendedorNombre: `${usuarioActual.nombres} ${usuarioActual.apellidos}`
          },
          'Borrador'
        );

    if (res.ok) {
      setNotificacion({
        tipo: 'info',
        mensaje:
          'Borrador guardado. Puedes completarlo y publicarlo cuando quieras.'
      });
      setTimeout(() => navigate('/mis-publicaciones'), 1200);
    } else {
      setNotificacion({ tipo: 'error', mensaje: res.error });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!usuarioActual) {
      setNotificacion({
        tipo: 'error',
        mensaje: 'Debes iniciar sesión para publicar un aviso.'
      });
      return;
    }

    const errs = validarFormularioAviso(formData);
    setErrores(errs);

    if (Object.keys(errs).length > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const res = esModoEdicion
      ? await editarAviso(id, { ...formData, estado: 'Publicado' })
      : await crearAviso(
          {
            ...formData,
            vendedorId: usuarioActual.id,
            vendedorNombre: `${usuarioActual.nombres} ${usuarioActual.apellidos}`
          },
          'Publicado'
        );

    if (res.ok) {
      setNotificacion({
        tipo: 'exito',
        mensaje: res.mensaje
      });
      setTimeout(() => navigate('/mis-publicaciones'), 1100);
    } else {
      setNotificacion({ tipo: 'error', mensaje: res.error });
    }
  };

  const totalErrores = Object.keys(errores).length;

  return (
    <div className="page-container">
      <div className="breadcrumbs">
        <Link to="/mis-publicaciones">Mis publicaciones</Link>
        <span>›</span>
        <span>{esModoEdicion ? 'Editar aviso' : 'Publicar nuevo aviso'}</span>
      </div>

      <div className="pub-form-header">
        <div>
          <h1 className="title-screen">
            {esModoEdicion ? 'Editar aviso' : 'Publicar nuevo aviso'}
          </h1>
          <p className="text-aux pub-form-subtitle">
            Completa los datos del artículo. Puedes guardarlo como borrador y
            terminarlo después.
          </p>
        </div>
      </div>

      {notificacion && (
        <Notificacion
          tipo={notificacion.tipo}
          titulo={notificacion.titulo}
          mensaje={notificacion.mensaje}
          onClose={() => setNotificacion(null)}
        />
      )}

      {totalErrores > 0 && (
        <Notificacion
          tipo="error"
          titulo="No se pudo publicar el aviso."
          mensaje={`Corrige los ${totalErrores} campos marcados en rojo antes de continuar.`}
        />
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="pub-form-grid">
          <SeccionDatosArticulo
            formData={formData}
            errores={errores}
            onChange={handleChange}
          />

          <SeccionFotosYPrecio
            idAviso={id}
            esModoEdicion={esModoEdicion}
            formData={formData}
            errores={errores}
            onChange={handleChange}
            onSeleccionarArchivos={handleSeleccionarArchivos}
            onMarcarPortada={handleMarcarPortada}
            onEliminarFoto={handleEliminarFoto}
          />
        </div>

        <div className="pub-form-footer">
          <Link to="/mis-publicaciones" className="btn btn-tertiary">
            Cancelar
          </Link>

          <div className="pub-form-footer-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleGuardarBorrador}
            >
              Guardar como borrador
            </button>
            <button type="submit" className="btn btn-primary">
              Publicar aviso
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
