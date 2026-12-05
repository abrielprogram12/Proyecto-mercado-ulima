import { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useAviso } from '../../../context/AvisoContext';
import { useOferta } from '../../../context/OfertaContext';
import { useAcuerdo } from '../../../context/AcuerdoContext';
import { formatearPrecio } from '../../../data/contratoDatos';
import { obtenerPortadaAviso } from '../../../data/imagenesDatos';
import FilaOferta from '../../../components/FilaOferta/FilaOferta';
import BadgeEstado from '../../../components/BadgeEstado/BadgeEstado';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import ModalOferta from '../../../components/Modales/ModalOferta';
import {
  PESTAÑAS_ESTADO_OFERTA,
  calcularConteosOfertas,
  filtrarOfertasPorEstado,
  agruparOfertasPorAviso
} from './ofertasUtils';
import './ofertas.css';

export default function OfertasRecibidasPage() {
  const { usuarioActual } = useAuth();
  const { obtenerAvisoPorId } = useAviso();
  const {
    ofertas,
    cargarOfertas,
    aceptarOferta,
    rechazarOferta,
    enviarContraoferta
  } = useOferta();
  const { crearAcuerdoDesdeOferta } = useAcuerdo();
  const navigate = useNavigate();

  useEffect(() => {
    cargarOfertas();
  }, [cargarOfertas]);

  const [filtroEstado, setFiltroEstado] = useState('Todas');
  const [ordenMonto, setOrdenMonto] = useState('monto_desc');
  const [notificacion, setNotificacion] = useState(null);
  const [ofertaEnContraoferta, setOfertaEnContraoferta] = useState(null);

  const usuarioId = usuarioActual?.id;

  const recibidas = useMemo(() => {
    if (!usuarioId) return [];
    return ofertas.filter((o) => o.vendedorId === usuarioId);
  }, [ofertas, usuarioId]);

  const enviadasCount = useMemo(() => {
    if (!usuarioId) return 0;
    return ofertas.filter((o) => o.compradorId === usuarioId).length;
  }, [ofertas, usuarioId]);

  const conteos = useMemo(() => {
    return calcularConteosOfertas(recibidas);
  }, [recibidas]);

  const recibidasFiltradas = useMemo(() => {
    return filtrarOfertasPorEstado(recibidas, filtroEstado);
  }, [recibidas, filtroEstado]);

  const gruposPorAviso = useMemo(() => {
    return agruparOfertasPorAviso(recibidasFiltradas, ordenMonto);
  }, [recibidasFiltradas, ordenMonto]);

  const handleAceptar = async (oferta) => {
    const otrasRechazadas = ofertas.filter(
      (o) =>
        o.id !== oferta.id &&
        o.avisoId === oferta.avisoId &&
        (o.estado === 'Enviada' || o.estado === 'Contraofertada')
    ).length;

    const resAcuerdo = await crearAcuerdoDesdeOferta(oferta, {
      otrasOfertasRechazadas: otrasRechazadas
    });

    if (!resAcuerdo.ok) {
      setNotificacion({
        tipo: 'error',
        mensaje: resAcuerdo.error
      });
      return;
    }

    const res = await aceptarOferta(oferta.id, resAcuerdo.acuerdo.id, oferta.monto);
    if (res.ok) {
      navigate(`/acuerdo-generado/${res.acuerdoId}`);
    }
  };

  const handleRechazar = async (oferta) => {
    const res = await rechazarOferta(oferta.id);
    if (res.ok) {
      setNotificacion({
        tipo: 'advertencia',
        mensaje: res.mensaje
      });
    }
  };

  const handleConfirmarContraoferta = async ({ monto, mensaje }) => {
    if (!ofertaEnContraoferta) return;
    const res = await enviarContraoferta(ofertaEnContraoferta.id, {
      monto,
      mensaje,
      autorNombre: usuarioActual
        ? `${usuarioActual.nombres.split(' ')[0]} ${usuarioActual.apellidos.split(' ')[0]}`
        : ofertaEnContraoferta.vendedorNombre,
      rolAutor: 'vendedor'
    });
    setOfertaEnContraoferta(null);
    if (res.ok) {
      setNotificacion({
        tipo: 'exito',
        mensaje: res.mensaje
      });
    }
  };

  return (
    <div className="page-container">
      <h1 className="title-screen of-page-title">Ofertas</h1>

      <div className="of-tabs-nav">
        <Link to="/ofertas" className="of-tab-link of-tab-link--active">
          Recibidas · {recibidas.length}
        </Link>
        <Link to="/ofertas-enviadas" className="of-tab-link">
          Enviadas · {enviadasCount}
        </Link>
      </div>

      {notificacion && (
        <Notificacion
          tipo={notificacion.tipo}
          mensaje={notificacion.mensaje}
          onClose={() => setNotificacion(null)}
        />
      )}

      <div className="of-filters-bar">
        <div className="of-filters-chips">
          {PESTAÑAS_ESTADO_OFERTA.map((tab) => (
            <button
              key={tab.clave}
              type="button"
              className={`chip chip-selectable ${
                filtroEstado === tab.clave ? 'active' : ''
              }`}
              onClick={() => setFiltroEstado(tab.clave)}
            >
              {tab.etiqueta} · {conteos[tab.clave]}
            </button>
          ))}
        </div>

        <div className="cat-orden-grupo">
          <span className="text-aux">Ordenar por</span>
          <select
            className="form-select cat-select-orden"
            value={ordenMonto}
            onChange={(e) => setOrdenMonto(e.target.value)}
          >
            <option value="monto_desc">Mayor monto</option>
            <option value="monto_asc">Menor monto</option>
            <option value="recientes">Más recientes</option>
          </select>
        </div>
      </div>

      {gruposPorAviso.length === 0 ? (
        <EstadoVacio
          icono="💬"
          titulo="Todavía no recibes ofertas"
          descripcion="Cuando algún estudiante envíe una oferta sobre tus avisos publicados, podrás aceptarla, rechazarla o contraofertar desde aquí."
          textoBoton="Ver mis publicaciones"
          rutaBoton="/mis-publicaciones"
        />
      ) : (
        <div className="of-groups-list">
          {gruposPorAviso.map((grupo) => {
            const avisoObj = obtenerAvisoPorId(grupo.avisoId) || {
              id: grupo.avisoId,
              titulo: grupo.avisoTitulo
            };
            const portada = obtenerPortadaAviso(avisoObj);

            return (
              <div
                key={grupo.avisoId}
                className="card-surface of-group-card"
              >
                <div className="of-group-header">
                  <div className="of-group-aviso-info">
                    <div className="striped-placeholder of-group-thumb">
                      {portada && (
                        <img
                          src={portada}
                          alt={grupo.avisoTitulo}
                          className="media-img-cover"
                        />
                      )}
                    </div>
                    <div>
                      <Link
                        to={`/aviso/${grupo.avisoId}`}
                        className="of-group-aviso-link"
                      >
                        {grupo.avisoTitulo}
                      </Link>
                      <div className="text-aux">
                        Precio pedido {formatearPrecio(grupo.precioPedido)} ·
                        mínimo aceptado {formatearPrecio(grupo.montoMinimo)} ·{' '}
                        {grupo.ofertas.length}{' '}
                        {grupo.ofertas.length === 1 ? 'oferta' : 'ofertas'}
                      </div>
                    </div>
                  </div>

                  <div>
                    {grupo.acuerdoGenerado ? (
                      <BadgeEstado
                        estado={`Acuerdo ${grupo.acuerdoGenerado} generado`}
                        variante="success"
                      />
                    ) : (
                      grupo.mejorMonto !== null && (
                        <div className="of-best-offer-box">
                          <span className="label-upper of-best-offer-label">
                            Mejor oferta
                          </span>
                          <strong className="of-best-offer-amount">
                            {formatearPrecio(grupo.mejorMonto)}
                          </strong>
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div>
                  {grupo.ofertas.map((of) => (
                    <FilaOferta
                      key={of.id}
                      oferta={of}
                      onAceptar={handleAceptar}
                      onContraofertar={(o) => setOfertaEnContraoferta(o)}
                      onRechazar={handleRechazar}
                      onVerHilo={(o) => navigate(`/ofertas/${o.id}/hilo`)}
                      onIrAcuerdo={(o) => {
                        if (o.acuerdoId) {
                          navigate(`/acuerdos/${o.acuerdoId}`);
                        }
                      }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalOferta
        abierto={Boolean(ofertaEnContraoferta)}
        onClose={() => setOfertaEnContraoferta(null)}
        modo="contraoferta"
        ofertaRecibida={ofertaEnContraoferta}
        aviso={
          ofertaEnContraoferta
            ? {
                id: ofertaEnContraoferta.avisoId,
                titulo: ofertaEnContraoferta.avisoTitulo,
                precio: ofertaEnContraoferta.precioPedido,
                montoMinimo: ofertaEnContraoferta.montoMinimo
              }
            : null
        }
        onConfirmar={handleConfirmarContraoferta}
      />
    </div>
  );
}
