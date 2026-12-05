import { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useAviso } from '../../../context/AvisoContext';
import { useOferta } from '../../../context/OfertaContext';
import { formatearPrecio } from '../../../data/contratoDatos';
import { obtenerPortadaAviso } from '../../../data/imagenesDatos';
import BadgeEstado from '../../../components/BadgeEstado/BadgeEstado';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import {
  PESTAÑAS_ESTADO_OFERTA,
  calcularConteosOfertas,
  filtrarOfertasPorEstado,
  ordenarOfertas
} from './ofertasUtils';
import './ofertas.css';

export default function OfertasEnviadasPage() {
  const { usuarioActual, obtenerUsuarioPorId } = useAuth();
  const { obtenerAvisoPorId } = useAviso();
  const { ofertas, cargarOfertas, retirarOferta } = useOferta();
  const navigate = useNavigate();

  useEffect(() => {
    cargarOfertas();
  }, [cargarOfertas]);

  const [filtroEstado, setFiltroEstado] = useState('Todas');
  const [ordenMonto, setOrdenMonto] = useState('recientes');
  const [notificacion, setNotificacion] = useState(null);

  const usuarioId = usuarioActual?.id || '';

  const enviadas = useMemo(() => {
    return ofertas.filter((o) => o.compradorId === usuarioId);
  }, [ofertas, usuarioId]);

  const recibidasCount = useMemo(() => {
    return ofertas.filter((o) => o.vendedorId === usuarioId).length;
  }, [ofertas, usuarioId]);

  const conteos = useMemo(() => {
    return calcularConteosOfertas(enviadas);
  }, [enviadas]);

  const enviadasFiltradas = useMemo(() => {
    const filtradas = filtrarOfertasPorEstado(enviadas, filtroEstado);
    return ordenarOfertas(filtradas, ordenMonto);
  }, [enviadas, filtroEstado, ordenMonto]);

  const handleRetirar = async (id) => {
    const res = await retirarOferta(id);
    if (res.ok) {
      setNotificacion({
        tipo: 'advertencia',
        mensaje: res.mensaje
      });
    } else {
      setNotificacion({
        tipo: 'error',
        mensaje: res.error
      });
    }
  };

  return (
    <div className="page-container">
      <h1 className="title-screen of-page-title">Ofertas</h1>

      <div className="of-tabs-nav">
        <Link to="/ofertas" className="of-tab-link">
          Recibidas · {recibidasCount}
        </Link>
        <Link
          to="/ofertas-enviadas"
          className="of-tab-link of-tab-link--active"
        >
          Enviadas · {enviadas.length}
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
            <option value="recientes">Más recientes</option>
            <option value="monto_desc">Mayor monto</option>
            <option value="monto_asc">Menor monto</option>
          </select>
        </div>
      </div>

      {enviadasFiltradas.length === 0 ? (
        <EstadoVacio
          icono="🏷️"
          titulo="No has enviado ofertas"
          descripcion="Cuando encuentres algo que te sirva en el catálogo, envía tu monto y el vendedor podrá aceptarlo, rechazarlo o proponerte otro precio."
          textoBoton="Explorar catálogo"
          rutaBoton="/catalogo"
        />
      ) : (
        <div className="of-sent-list">
          {enviadasFiltradas.map((of) => {
            const esContraoferta = of.estado === 'Contraofertada';
            const avisoObj = obtenerAvisoPorId(of.avisoId) || {
              id: of.avisoId,
              titulo: of.avisoTitulo
            };
            const portada = obtenerPortadaAviso(avisoObj);
            const vendedorObj = obtenerUsuarioPorId(of.vendedorId);
            const reputacionVendedor =
              vendedorObj?.reputacion ?? of.vendedorReputacion ?? 0;

            return (
              <div
                key={of.id}
                className={`card-surface of-sent-card ${
                  esContraoferta ? 'of-sent-card--counter' : ''
                }`}
              >
                <div className="of-sent-left">
                  <div className="striped-placeholder of-sent-thumb">
                    {portada && (
                      <img
                        src={portada}
                        alt={of.avisoTitulo}
                        className="media-img-cover"
                      />
                    )}
                  </div>
                  <div>
                    <Link
                      to={`/aviso/${of.avisoId}`}
                      className="of-group-aviso-link"
                    >
                      {of.avisoTitulo}
                    </Link>
                    <div className="text-aux">
                      Vendedor: {of.vendedorNombre} · {reputacionVendedor} ★
                      {of.mensaje ? ` · ${of.mensaje}` : ''}
                    </div>
                  </div>
                </div>

                <div className="of-sent-right">
                  <div className="of-sent-price-box">
                    <span className="price-text of-sent-price-main">
                      {formatearPrecio(of.monto)}
                    </span>
                    <span className="text-aux of-sent-price-sub">
                      {esContraoferta && of.montoContraoferta
                        ? `contraoferta ${formatearPrecio(of.montoContraoferta)}`
                        : `precio pedido ${formatearPrecio(of.precioPedido)}`}
                    </span>
                  </div>

                  <BadgeEstado estado={of.estado} />

                  <div className="of-sent-actions">
                    {of.estado === 'Enviada' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => navigate(`/ofertas/${of.id}/hilo`)}
                        >
                          Ver hilo
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm of-btn-danger-text"
                          onClick={() => handleRetirar(of.id)}
                        >
                          Retirar
                        </button>
                      </>
                    )}

                    {of.estado === 'Contraofertada' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => navigate(`/ofertas/${of.id}/hilo`)}
                      >
                        Responder
                      </button>
                    )}

                    {of.estado === 'Aceptada' && of.acuerdoId && (
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => navigate(`/acuerdos/${of.acuerdoId}`)}
                      >
                        Ir al acuerdo
                      </button>
                    )}

                    {(of.estado === 'Rechazada' || of.estado === 'Vencida') && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => navigate(`/ofertas/${of.id}/hilo`)}
                      >
                        Ver hilo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="of-rules-banner">
        <strong>Reglas de la negociación.</strong> Una sola oferta activa por
        aviso. Solo puedes retirar tu oferta mientras el vendedor no haya
        respondido. Toda oferta sin respuesta vence a los 7 días.
      </div>
    </div>
  );
}