import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useAviso } from '../../../context/AvisoContext';
import { useOferta } from '../../../context/OfertaContext';
import { useAcuerdo } from '../../../context/AcuerdoContext';
import { formatearPrecio } from '../../../data/contratoDatos';
import { obtenerPortadaAviso } from '../../../data/imagenesDatos';
import BadgeEstado from '../../../components/BadgeEstado/BadgeEstado';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import ModalOferta from '../../../components/Modales/ModalOferta';
import BarraAccionesHilo from './BarraAccionesHilo';
import PanelLateralNegociacion from './PanelLateralNegociacion';
import {
  obtenerMovimientosHilo,
  obtenerInicialesComprador
} from './ofertasUtils';
import './ofertas.css';

export default function HiloNegociacionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuarioActual, obtenerUsuarioPorId } = useAuth();
  const { obtenerAvisoPorId } = useAviso();
  const {
    obtenerOfertaPorId,
    ofertas,
    cargarOfertas,
    yaCargoOfertas,
    aceptarOferta,
    rechazarOferta,
    enviarContraoferta,
    retirarOferta
  } = useOferta();
  const { crearAcuerdoDesdeOferta } = useAcuerdo();

  const [modalAbierto, setModalAbierto] = useState(false);
  const [notificacion, setNotificacion] = useState(null);

  useEffect(() => {
    cargarOfertas();
  }, [cargarOfertas]);

  const oferta = obtenerOfertaPorId(id);

  if (!oferta && !yaCargoOfertas) {
    return (
      <div className="page-container">
        <p className="text-aux">Cargando hilo de negociación...</p>
      </div>
    );
  }

  if (!oferta) {
    return (
      <div className="page-container">
        <EstadoVacio
          icono="💬"
          titulo="Negociación no encontrada"
          descripcion="La oferta que intentas consultar no existe o fue retirada."
          textoBoton="Volver a ofertas"
          rutaBoton="/ofertas"
        />
      </div>
    );
  }

  const esVendedor = usuarioActual?.id === oferta.vendedorId;
  const esComprador = usuarioActual?.id === oferta.compradorId;

  const movimientos = obtenerMovimientosHilo(oferta);
  const ultimoMovimiento = movimientos[movimientos.length - 1];
  const primeraOfertaMonto = movimientos[0]?.monto || oferta.monto;
  const ultimaCompradorMonto = oferta.monto;
  const contraofertaVigente = oferta.montoContraoferta || null;

  const avisoObj = obtenerAvisoPorId(oferta.avisoId) || {
    id: oferta.avisoId,
    titulo: oferta.avisoTitulo
  };
  const portadaAviso = obtenerPortadaAviso(avisoObj);

  const contraparteUsuario =
    obtenerUsuarioPorId(esVendedor ? oferta.compradorId : oferta.vendedorId) ||
    (esVendedor ? oferta.comprador : oferta.aviso?.vendedor);
  const contraparteNombre = esVendedor
    ? oferta.compradorNombre
    : oferta.vendedorNombre;
  const inicialesContraparte = obtenerInicialesComprador(contraparteNombre);
  const inicialesVendedor = obtenerInicialesComprador(oferta.vendedorNombre);
  const inicialesComprador = obtenerInicialesComprador(oferta.compradorNombre);

  const cerrarAcuerdoConMonto = async (montoFinal) => {
    const otrasRechazadas = ofertas.filter(
      (o) =>
        o.id !== oferta.id &&
        o.avisoId === oferta.avisoId &&
        (o.estado === 'Enviada' || o.estado === 'Contraofertada')
    ).length;

    const ofertaConMonto = { ...oferta, monto: montoFinal };
    const resAcuerdo = await crearAcuerdoDesdeOferta(ofertaConMonto, {
      otrasOfertasRechazadas: otrasRechazadas
    });

    if (!resAcuerdo.ok) {
      setNotificacion({ tipo: 'error', mensaje: resAcuerdo.error });
      return;
    }

    const res = await aceptarOferta(oferta.id, resAcuerdo.acuerdo.id, montoFinal);
    if (res.ok) {
      navigate(`/acuerdo-generado/${res.acuerdoId}`);
    }
  };

  const handleAceptarComoVendedor = () => {
    if (!esVendedor) return;
    cerrarAcuerdoConMonto(ultimaCompradorMonto);
  };

  const handleAceptarContraofertaComoComprador = () => {
    if (!esComprador || !contraofertaVigente) return;
    cerrarAcuerdoConMonto(contraofertaVigente);
  };

  const handleRechazar = async () => {
    const res = await rechazarOferta(oferta.id);
    if (res.ok) {
      setNotificacion({
        tipo: 'advertencia',
        mensaje: res.mensaje
      });
    }
  };

  const handleRetirarComoComprador = async () => {
    const res = await retirarOferta(oferta.id);
    if (res.ok) {
      navigate('/ofertas-enviadas');
    } else {
      setNotificacion({
        tipo: 'error',
        mensaje: res.error
      });
    }
  };

  const handleEnviarPropuestaModal = async ({ monto, mensaje }) => {
    const nombreCorto = usuarioActual
      ? `${usuarioActual.nombres.split(' ')[0]} ${usuarioActual.apellidos.split(' ')[0]}`
      : esVendedor
      ? oferta.vendedorNombre
      : oferta.compradorNombre;

    const res = await enviarContraoferta(oferta.id, {
      monto,
      mensaje,
      autorNombre: nombreCorto,
      rolAutor: esVendedor ? 'vendedor' : 'comprador'
    });
    setModalAbierto(false);
    if (res.ok) {
      setNotificacion({
        tipo: 'exito',
        mensaje: res.mensaje
      });
    }
  };

  const obtenerTextoEstadoHilo = () => {
    if (oferta.estado === 'Contraofertada') {
      const ultimoFueVendedor = ultimoMovimiento?.rolAutor === 'vendedor';
      if (ultimoFueVendedor) {
        return esComprador
          ? 'Contraoferta recibida — tu turno de responder'
          : 'Contraofertada — esperando al comprador';
      }
      return esVendedor
        ? 'Nueva propuesta del comprador — tu turno'
        : 'Propuesta enviada — esperando al vendedor';
    }
    if (oferta.estado === 'Enviada') {
      return esVendedor
        ? 'Oferta recibida — esperando tu respuesta'
        : 'Oferta enviada — esperando al vendedor';
    }
    return oferta.estado;
  };

  return (
    <div className="page-container">
      <div className="breadcrumbs">
        <Link to={esComprador ? '/ofertas-enviadas' : '/ofertas'}>
          {esComprador ? 'Ofertas enviadas' : 'Ofertas recibidas'}
        </Link>
        <span>›</span>
        <Link to={`/aviso/${oferta.avisoId}`}>{oferta.avisoTitulo}</Link>
        <span>›</span>
        <span>{contraparteNombre}</span>
      </div>

      {notificacion && (
        <Notificacion
          tipo={notificacion.tipo}
          mensaje={notificacion.mensaje}
          onClose={() => setNotificacion(null)}
        />
      )}

      <div className="of-thread-layout">
        <div className="card-surface of-thread-main-card">
          <div className="of-thread-header">
            <div>
              <h1 className="title-screen of-thread-title">
                Negociación con {contraparteNombre}
              </h1>
              <span className="text-aux">
                Iniciada el {oferta.fecha} · {movimientos.length}{' '}
                {movimientos.length === 1 ? 'movimiento' : 'movimientos'}
              </span>
            </div>

            <BadgeEstado estado={obtenerTextoEstadoHilo()} />
          </div>

          <div className="of-timeline-list">
            {movimientos.map((mov, index) => {
              const movDeVendedor = mov.rolAutor === 'vendedor';
              const esMio =
                (esVendedor && movDeVendedor) ||
                (esComprador && !movDeVendedor);
              const esUltimo = index === movimientos.length - 1;

              const bubbleClass = [
                'of-timeline-bubble',
                movDeVendedor
                  ? esUltimo
                    ? 'of-timeline-bubble--seller-latest'
                    : 'of-timeline-bubble--seller'
                  : '',
                esUltimo ? 'of-timeline-bubble--latest' : ''
              ]
                .filter(Boolean)
                .join(' ');

              const etiquetaAutor = esMio
                ? `Tú (${esVendedor ? 'vendedor/a' : 'comprador/a'})`
                : movDeVendedor
                ? oferta.vendedorNombre
                : oferta.compradorNombre;

              return (
                <div
                  key={mov.id || index}
                  className={`of-timeline-item ${
                    movDeVendedor ? 'of-timeline-item--seller' : ''
                  }`}
                >
                  <div
                    className={`of-timeline-avatar ${
                      movDeVendedor ? 'of-timeline-avatar--seller' : ''
                    }`}
                  >
                    {movDeVendedor ? inicialesVendedor : inicialesComprador}
                  </div>

                  <div className={bubbleClass}>
                    <div className="of-timeline-bubble-top">
                      <div className="of-timeline-author-row">
                        <strong>{etiquetaAutor}</strong>
                        <BadgeEstado
                          estado={mov.tipo}
                          variante={movDeVendedor ? 'warning' : 'info'}
                        />
                      </div>
                      <span className="text-aux">{mov.fechaHora}</span>
                    </div>

                    <div className="of-timeline-amount-row">
                      <strong className="price-text of-timeline-price">
                        {formatearPrecio(mov.monto)}
                      </strong>{' '}
                      {mov.notaMonto && (
                        <span className="text-aux">{mov.notaMonto}</span>
                      )}
                    </div>

                    {mov.mensaje && (
                      <p className="of-timeline-msg">«{mov.mensaje}»</p>
                    )}

                    {esUltimo &&
                      oferta.fechaVencimiento &&
                      (oferta.estado === 'Enviada' ||
                        oferta.estado === 'Contraofertada') && (
                        <span className="text-aux of-timeline-expiry">
                          Vence sin respuesta el {oferta.fechaVencimiento}.
                        </span>
                      )}
                  </div>
                </div>
              );
            })}
          </div>

          <BarraAccionesHilo
            oferta={oferta}
            esVendedor={esVendedor}
            esComprador={esComprador}
            ultimoMovimiento={ultimoMovimiento}
            ultimaCompradorMonto={ultimaCompradorMonto}
            contraofertaVigente={contraofertaVigente}
            onAceptarVendedor={handleAceptarComoVendedor}
            onAceptarContraofertaComprador={handleAceptarContraofertaComoComprador}
            onAbrirModalPropuesta={() => setModalAbierto(true)}
            onRechazar={handleRechazar}
            onRetirarComprador={handleRetirarComoComprador}
            onIrAcuerdo={() =>
              oferta.acuerdoId && navigate(`/acuerdos/${oferta.acuerdoId}`)
            }
          />
        </div>

        <PanelLateralNegociacion
          oferta={oferta}
          esVendedor={esVendedor}
          portadaAviso={portadaAviso}
          contraparteUsuario={contraparteUsuario}
          contraparteNombre={contraparteNombre}
          inicialesContraparte={inicialesContraparte}
          primeraOfertaMonto={primeraOfertaMonto}
          ultimaCompradorMonto={ultimaCompradorMonto}
          contraofertaVigente={contraofertaVigente}
        />
      </div>

      <ModalOferta
        abierto={modalAbierto}
        onClose={() => setModalAbierto(false)}
        modo={esVendedor ? 'contraoferta' : 'propuesta-comprador'}
        ofertaRecibida={oferta}
        aviso={{
          id: oferta.avisoId,
          titulo: oferta.avisoTitulo,
          precio: oferta.precioPedido,
          montoMinimo: oferta.montoMinimo,
          aceptaOfertas: true
        }}
        onConfirmar={handleEnviarPropuestaModal}
      />
    </div>
  );
}
