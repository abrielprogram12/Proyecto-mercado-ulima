import { useState, useRef, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useAviso } from '../../../context/AvisoContext';
import {
  leerArchivoImagen,
  obtenerFotosEnriquecidasAviso
} from '../../../data/imagenesDatos';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import './publicaciones.css';

export default function CargaFotografiasPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    obtenerAvisoPorId,
    cargarAvisos,
    yaCargoAvisos,
    actualizarFotosAviso
  } = useAviso();
  const inputFotosRef = useRef(null);

  useEffect(() => {
    cargarAvisos();
  }, [cargarAvisos]);

  const aviso = obtenerAvisoPorId(id);

  const [fotos, setFotos] = useState(() => {
    if (aviso) {
      return obtenerFotosEnriquecidasAviso(aviso);
    }
    return [];
  });

  useEffect(() => {
    if (aviso && fotos.length === 0 && Array.isArray(aviso.fotos) && aviso.fotos.length > 0) {
      setFotos(obtenerFotosEnriquecidasAviso(aviso));
    }
  }, [aviso?.id]);

  const [arrastrando, setArrastrando] = useState(false);
  const [notificacion, setNotificacion] = useState(null);

  if (!aviso && !yaCargoAvisos) {
    return (
      <div className="page-container">
        <p className="text-aux">Cargando fotografías...</p>
      </div>
    );
  }

  if (!aviso) {
    return (
      <div className="page-container">
        <EstadoVacio
          icono="🖼️"
          titulo="Aviso no encontrado"
          descripcion="No encontramos la publicación cuyas fotografías deseas administrar."
          textoBoton="Volver a mis publicaciones"
          rutaBoton="/mis-publicaciones"
        />
      </div>
    );
  }

  const procesarListaArchivos = async (fileList) => {
    const archivos = Array.from(fileList || []);
    if (archivos.length === 0) return;

    const cupo = 6 - fotos.length;
    if (cupo <= 0) {
      setNotificacion({
        tipo: 'advertencia',
        titulo: 'Límite alcanzado.',
        mensaje: 'Cada aviso puede tener hasta un máximo de 6 fotografías.'
      });
      return;
    }

    const seleccionados = archivos.slice(0, cupo);
    const nuevas = [];
    let errorUltimo = null;

    for (const file of seleccionados) {
      const res = await leerArchivoImagen(file);
      if (!res.ok) {
        errorUltimo = res.error;
      } else {
        nuevas.push({
          id: `f-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          etiqueta: res.nombre.replace(/\.[^.]+$/, ''),
          url: res.url,
          principal: false
        });
      }
    }

    if (errorUltimo) {
      setNotificacion({
        tipo: 'error',
        titulo: 'No se pudo cargar un archivo.',
        mensaje: errorUltimo
      });
    }

    if (nuevas.length > 0) {
      setFotos((prev) =>
        [...prev, ...nuevas].map((f, idx) => ({
          ...f,
          principal: idx === 0
        }))
      );
      if (!errorUltimo) {
        setNotificacion({
          tipo: 'exito',
          titulo: 'Fotografía cargada.',
          mensaje: `Se agregaron ${nuevas.length} ${
            nuevas.length === 1 ? 'fotografía' : 'fotografías'
          } a la galería.`
        });
      }
    }
  };

  const handleSeleccionarArchivos = (e) => {
    const files = e.target.files;
    e.target.value = '';
    procesarListaArchivos(files);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setArrastrando(false);
    procesarListaArchivos(e.dataTransfer?.files);
  };

  const moverFoto = (index, direccion) => {
    const destino = index + direccion;
    if (destino < 0 || destino >= fotos.length) return;
    const copia = [...fotos];
    const [extraida] = copia.splice(index, 1);
    copia.splice(destino, 0, extraida);
    setFotos(copia.map((f, idx) => ({ ...f, principal: idx === 0 })));
  };

  const hacerPrincipal = (index) => {
    if (index === 0) return;
    const copia = [...fotos];
    const [extraida] = copia.splice(index, 1);
    copia.unshift(extraida);
    setFotos(copia.map((f, idx) => ({ ...f, principal: idx === 0 })));
  };

  const eliminarFoto = (idFoto) => {
    setFotos((prev) =>
      prev
        .filter((f) => f.id !== idFoto)
        .map((f, idx) => ({ ...f, principal: idx === 0 }))
    );
  };

  const handleGuardarFotos = async () => {
    if (fotos.length === 0) {
      setNotificacion({
        tipo: 'error',
        titulo: 'Falta al menos una fotografía.',
        mensaje: 'Agrega por lo menos 1 imagen para la portada del aviso.'
      });
      return;
    }

    const res = await actualizarFotosAviso(aviso.id, fotos);
    if (res.ok) {
      setNotificacion({
        tipo: 'exito',
        titulo: 'Éxito.',
        mensaje: res.mensaje
      });
      setTimeout(() => navigate('/mis-publicaciones'), 1200);
    }
  };

  return (
    <div className="page-container">
      <div className="breadcrumbs">
        <Link to="/mis-publicaciones">Mis publicaciones</Link>
        <span>›</span>
        <Link to={`/editar-aviso/${aviso.id}`}>{aviso.titulo}</Link>
        <span>›</span>
        <span>Fotografías</span>
      </div>

      {notificacion && (
        <Notificacion
          tipo={notificacion.tipo}
          titulo={notificacion.titulo}
          mensaje={notificacion.mensaje}
          onClose={() => setNotificacion(null)}
        />
      )}

      <div className="pub-photos-grid">
        <div className="card-surface pub-photos-card">
          <h1 className="title-screen pub-photos-title">
            Fotografías del aviso
          </h1>
          <p className="text-aux pub-photos-subtitle">
            Arrastra tus imágenes o selecciónalas desde tu dispositivo. Puedes
            subir de 1 a 6 fotos en JPG, PNG o WEBP (máximo 5 MB cada una).
          </p>

          <input
            ref={inputFotosRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="pub-input-oculto"
            onChange={handleSeleccionarArchivos}
          />

          <div
            onClick={() => inputFotosRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={handleDrop}
            className={`pub-dropzone ${
              arrastrando ? 'pub-dropzone--dragging' : ''
            }`}
          >
            <div className="pub-dropzone-icon">+</div>
            <strong className="pub-dropzone-title">
              Suelta tus fotos aquí o haz clic para buscarlas en tu equipo
            </strong>
            <span className="text-aux">
              Formatos permitidos: JPG, PNG, WEBP · Peso máximo por foto: 5 MB
            </span>
          </div>

          <div className="pub-reorder-header">
            <span className="label-upper">
              Orden de aparición · {fotos.length} de 6 cargadas
            </span>
            <span className="text-aux">
              Usa las flechas o «Hacer principal» para reordenar
            </span>
          </div>

          <div className="pub-reorder-slots">
            {Array.from({ length: 6 }).map((_, idx) => {
              const foto = fotos[idx];
              if (foto) {
                return (
                  <div
                    key={foto.id}
                    className={`pub-reorder-item ${
                      idx === 0 ? 'pub-reorder-item--principal' : ''
                    }`}
                  >
                    <div className="striped-placeholder pub-reorder-preview">
                      {foto.url ? (
                        <img
                          src={foto.url}
                          alt={foto.etiqueta}
                          className="media-img-cover"
                        />
                      ) : (
                        <span>{foto.etiqueta || 'sin foto'}</span>
                      )}
                      {idx === 0 && (
                        <span className="pub-reorder-badge">
                          1 · PRINCIPAL
                        </span>
                      )}
                    </div>

                    <div className="pub-reorder-controls">
                      <div className="pub-reorder-arrows">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moverFoto(idx, -1)}
                          className="pub-arrow-btn"
                          title="Mover a la izquierda"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          disabled={idx === fotos.length - 1}
                          onClick={() => moverFoto(idx, 1)}
                          className="pub-arrow-btn"
                          title="Mover a la derecha"
                        >
                          →
                        </button>
                      </div>

                      <div className="pub-reorder-right">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => hacerPrincipal(idx)}
                            className="pub-btn-hacer-principal"
                          >
                            Principal
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => eliminarFoto(foto.id)}
                          className="pub-btn-eliminar-foto"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <button
                  key={`slot-${idx}`}
                  type="button"
                  onClick={() => inputFotosRef.current?.click()}
                  className="pub-reorder-empty"
                >
                  {idx + 1} · Vacío (+ Agregar)
                </button>
              );
            })}
          </div>

          <div className="pub-photos-footer">
            <Link
              to={`/editar-aviso/${aviso.id}`}
              className="btn btn-tertiary"
            >
              ← Volver al formulario
            </Link>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGuardarFotos}
            >
              Guardar fotografías
            </button>
          </div>
        </div>

        <div className="pub-side-stack">
          <div className="card-surface pub-card-side">
            <h2 className="title-section pub-section-title">
              Recomendaciones para tus fotos
            </h2>
            <div className="pub-tips-list">
              <p className="text-body">
                <strong>1. Portada nítida:</strong> Coloca como primera foto la
                portada completa del libro, calculadora o instrumento con luz
                natural.
              </p>
              <p className="text-body">
                <strong>2. Muestra el estado real:</strong> Incluye fotos del
                lomo, páginas interiores o cualquier detalle de uso mencionado
                en la descripción.
              </p>
              <p className="text-body">
                <strong>3. Accesorios incluidos:</strong> Si entregas estuche,
                manual, separador o tablas impresas, súbelos en las casillas
                adicionales.
              </p>
            </div>
          </div>

          <div className="card-surface pub-card-side">
            <span className="label-upper">Requisitos técnicos</span>
            <p className="text-aux">
              • Mínimo 1 fotografía y máximo 6 por publicación.
              <br />• Formatos admitidos: <strong>JPG, PNG y WEBP</strong>.
              <br />• Tamaño máximo por archivo: <strong>5 MB</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
