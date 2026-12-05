import { useState, useMemo, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useAviso } from '../../../context/AvisoContext';
import { useOferta } from '../../../context/OfertaContext';
import { useReporte } from '../../../context/ReporteContext';
import { obtenerIniciales } from '../../../data/contratoDatos';
import { obtenerFotosEnriquecidasAviso } from '../../../data/imagenesDatos';
import GaleriaFotos from '../../../components/GaleriaFotos/GaleriaFotos';
import TarjetaAviso from '../../../components/TarjetaAviso/TarjetaAviso';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import ModalOferta from '../../../components/Modales/ModalOferta';
import ModalReporte from '../../../components/Modales/ModalReporte';
import PanelCompraAviso from './PanelCompraAviso';
import './catalogo.css';

export default function DetalleAvisoUsuarioPage() {
  const { id } = useParams();
  const { usuarioActual, obtenerUsuarioPorId } = useAuth();
  const {
    obtenerAvisoPorId,
    avisos,
    cargarAvisos,
    yaCargoAvisos,
    toggleFavorito,
    esFavorito
  } = useAviso();
  const { ofertas, cargarOfertas, enviarOferta, retirarOferta } = useOferta();
  const { crearReporte } = useReporte();

  const [modalOfertaAbierto, setModalOfertaAbierto] = useState(false);
  const [modalReporteAbierto, setModalReporteAbierto] = useState(false);
  const [notificacion, setNotificacion] = useState(null);

  useEffect(() => {
    cargarAvisos();
    cargarOfertas();
  }, [cargarAvisos, cargarOfertas]);

  const aviso = obtenerAvisoPorId(id);
  const vendedor = obtenerUsuarioPorId(aviso?.vendedorId) || aviso?.vendedor;

  const esPropioAviso = Boolean(
    usuarioActual && aviso && aviso.vendedorId === usuarioActual.id
  );

  const ofertaActivaUsuario = useMemo(() => {
    if (!aviso || !usuarioActual) return null;
    return (
      ofertas.find(
        (o) =>
          o.avisoId === aviso.id &&
          o.compradorId === usuarioActual.id &&
          (o.estado === 'Enviada' || o.estado === 'Contraofertada')
      ) || null
    );
  }, [ofertas, aviso, usuarioActual]);

  const similares = useMemo(() => {
    if (!aviso) return [];
    return avisos
      .filter(
        (a) =>
          a.id !== aviso.id &&
          a.estado === 'Publicado' &&
          (a.curso === aviso.curso || a.categoria === aviso.categoria)
      )
      .slice(0, 3);
  }, [avisos, aviso]);

  if (!aviso && !yaCargoAvisos) {
    return (
      <div className="page-container">
        <p className="text-aux">Cargando publicación...</p>
      </div>
    );
  }

  if (!aviso) {
    return (
      <div className="page-container">
        <EstadoVacio
          icono="🔍"
          titulo="Aviso no encontrado"
          descripcion="La publicación que intentas consultar no existe o fue retirada del catálogo."
          textoBoton="Volver al catálogo"
          rutaBoton="/catalogo"
        />
      </div>
    );
  }

  const enFavoritos = usuarioActual
    ? esFavorito(usuarioActual.id, aviso.id)
    : false;

  const partesVendedor = (aviso.vendedorNombre || '').split(' ');
  const inicialesVendedor = vendedor
    ? obtenerIniciales(vendedor.nombres, vendedor.apellidos)
    : obtenerIniciales(partesVendedor[0], partesVendedor[1]);

  const fotosGaleria = obtenerFotosEnriquecidasAviso(aviso);

  const handleConfirmarOferta = async ({ monto, mensaje }) => {
    if (!usuarioActual) {
      setNotificacion({
        tipo: 'error',
        mensaje: 'Debes iniciar sesión para enviar una oferta.'
      });
      return;
    }

    const res = await enviarOferta({
      aviso,
      comprador: usuarioActual,
      monto,
      mensaje
    });

    if (res.ok) {
      setModalOfertaAbierto(false);
      setNotificacion({
        tipo: 'exito',
        mensaje: res.mensaje
      });
    } else {
      setNotificacion({
        tipo: 'error',
        mensaje: res.error
      });
    }
  };

  const handleRetirarOfertaActiva = async () => {
    if (!ofertaActivaUsuario) return;
    const res = await retirarOferta(ofertaActivaUsuario.id);
    if (res.ok) {
      setNotificacion({
        tipo: 'advertencia',
        mensaje: res.mensaje
      });
    }
  };

  const handleEnviarReporte = async ({ motivo, descripcion }) => {
    const res = await crearReporte({
      tipo: 'Aviso',
      elementoId: aviso.id,
      elementoTitulo: aviso.titulo,
      elementoSubtitulo: `Aviso de ${aviso.vendedorNombre}`,
      usuarioReportadoId: aviso.vendedorId,
      usuarioReportadoNombre: aviso.vendedorNombre,
      motivo,
      descripcion,
      reportante: usuarioActual
    });

    if (res.ok) {
      setModalReporteAbierto(false);
      setNotificacion({
        tipo: 'exito',
        mensaje: res.mensaje
      });
    }
  };

  const esVendido = aviso.estado === 'Vendido';
  const esPausado = aviso.estado === 'Pausado';

  return (
    <div className="page-container">
      <div className="breadcrumbs">
        <Link to="/catalogo">Catálogo</Link>
        <span>›</span>
        <span>{aviso.categoria}</span>
        {aviso.curso && (
          <>
            <span>›</span>
            <span>{aviso.curso}</span>
          </>
        )}
      </div>

      {notificacion && (
        <Notificacion
          tipo={notificacion.tipo}
          mensaje={notificacion.mensaje}
          onClose={() => setNotificacion(null)}
        />
      )}

      <div className="cat-detalle-columnas">
        <div className="cat-pila">
          <GaleriaFotos fotos={fotosGaleria} vendido={esVendido} />

          <div className="card-surface cat-tarjeta">
            <h2 className="title-section cat-titulo-primario">Descripción</h2>
            <p className="cat-descripcion-texto">{aviso.descripcion}</p>

            <div className="cat-ficha-meta">
              <div>
                <span className="label-upper">Categoría</span>
                <strong>{aviso.categoria}</strong>
              </div>
              <div>
                <span className="label-upper">Curso</span>
                <strong>{aviso.curso || 'General'}</strong>
              </div>
              <div>
                <span className="label-upper">Estado</span>
                <strong>{aviso.condicion}</strong>
              </div>
              <div>
                <span className="label-upper">Publicado</span>
                <strong>{aviso.fechaPublicacion}</strong>
              </div>
            </div>
          </div>

          {similares.length > 0 && (
            <div>
              <h2 className="title-section cat-titulo-primario">
                Avisos similares en {aviso.curso || aviso.categoria}
              </h2>
              <div className="cat-similares-grid">
                {similares.map((sim) => (
                  <TarjetaAviso
                    key={sim.id}
                    aviso={sim}
                    mostrarCorazon={false}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <PanelCompraAviso
          aviso={aviso}
          vendedor={vendedor}
          inicialesVendedor={inicialesVendedor}
          esPropioAviso={esPropioAviso}
          esVendido={esVendido}
          esPausado={esPausado}
          ofertaActivaUsuario={ofertaActivaUsuario}
          enFavoritos={enFavoritos}
          onAbrirModalOferta={() => setModalOfertaAbierto(true)}
          onRetirarOfertaActiva={handleRetirarOfertaActiva}
          onToggleFavorito={() =>
            usuarioActual && toggleFavorito(usuarioActual.id, aviso.id)
          }
          onAbrirModalReporte={() => setModalReporteAbierto(true)}
        />
      </div>

      <ModalOferta
        abierto={modalOfertaAbierto}
        onClose={() => setModalOfertaAbierto(false)}
        modo="oferta"
        aviso={aviso}
        onConfirmar={handleConfirmarOferta}
      />

      <ModalReporte
        abierto={modalReporteAbierto}
        onClose={() => setModalReporteAbierto(false)}
        tituloElemento={aviso.titulo}
        subtituloElemento={`Publicado por ${aviso.vendedorNombre} · ${aviso.fechaPublicacion}`}
        onEnviarReporte={handleEnviarReporte}
      />
    </div>
  );
}
