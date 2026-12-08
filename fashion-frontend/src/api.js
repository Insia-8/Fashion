import axios from 'axios'
const BASE = '/api'

export const detectClothing = (formData) =>
  axios.post(`${BASE}/detect`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })

export const getWardrobe = () => axios.get(`${BASE}/wardrobe`)
export const deleteItem  = (id) => axios.delete(`${BASE}/wardrobe/${id}`)
export const getOutfits  = () => axios.get(`${BASE}/outfits`)
export const getShopping = (params) => axios.get(`${BASE}/shopping`, { params })