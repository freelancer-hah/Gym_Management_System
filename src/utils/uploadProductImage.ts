import { supabase } from '../supabase'

export async function uploadProductImage(file: File, productCode: string): Promise<string> {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const fileName = `${productCode}-${Date.now()}.${ext}`

    const { error } = await supabase.storage
        .from('product-images')
        .upload(fileName, file, { cacheControl: '3600', upsert: false })

    if (error) throw error

    const { data } = supabase.storage
        .from('product-images')
        .getPublicUrl(fileName)

    return data.publicUrl
}